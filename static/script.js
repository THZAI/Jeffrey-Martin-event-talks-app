document.addEventListener("DOMContentLoaded", () => {
    // App State
    let releaseNotes = [];
    let activeFilter = "all";
    let searchQuery = "";
    let selectedNote = null;
    let dateFilter = "all";
    let customStartDate = null;
    let customEndDate = null;
    let sortBy = "newest";

    // Elements
    const refreshBtn = document.getElementById("refresh-btn");
    const refreshIcon = document.getElementById("refresh-icon");
    const exportCsvBtn = document.getElementById("export-csv-btn");
    const themeToggleBtn = document.getElementById("theme-toggle");
    const themeIcon = document.getElementById("theme-icon");
    const searchInput = document.getElementById("search-input");
    const clearSearchBtn = document.getElementById("clear-search");
    const filterTabs = document.querySelectorAll(".filter-tab");
    const notesFeed = document.getElementById("notes-feed");
    const skeletonLoader = document.getElementById("loading-skeleton");
    const emptyState = document.getElementById("empty-state");
    const resetFiltersBtn = document.getElementById("reset-filters-btn");
    const statusMessage = document.getElementById("status-message");
    const statusText = document.getElementById("status-text");

    // Date Filter Elements
    const dateRangeSelect = document.getElementById("date-range-select");
    const customDateContainer = document.getElementById("custom-date-container");
    const startDateInput = document.getElementById("start-date-input");
    const endDateInput = document.getElementById("end-date-input");
    const applyCustomDateBtn = document.getElementById("apply-custom-date");
    const sortSelect = document.getElementById("sort-select");

    // Modal Elements
    const tweetModal = document.getElementById("tweet-modal");
    const closeModalBtn = document.getElementById("close-modal");
    const cancelTweetBtn = document.getElementById("cancel-tweet");
    const sendTweetBtn = document.getElementById("send-tweet");
    const modalBadge = document.getElementById("modal-badge");
    const modalDate = document.getElementById("modal-date");
    const modalSourceText = document.getElementById("modal-source-text");
    const tweetTextarea = document.getElementById("tweet-textarea");
    const charCounter = document.getElementById("char-counter");

    // Theme Initialization
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light") {
        document.body.classList.add("light-theme");
        themeIcon.className = "fa-regular fa-moon";
    }

    // Load Initial Data
    fetchReleaseNotes();

    // Event Listeners
    refreshBtn.addEventListener("click", fetchReleaseNotes);
    exportCsvBtn.addEventListener("click", exportToCSV);
    
    themeToggleBtn.addEventListener("click", () => {
        document.body.classList.toggle("light-theme");
        const isLight = document.body.classList.contains("light-theme");
        themeIcon.className = isLight ? "fa-regular fa-moon" : "fa-regular fa-sun";
        localStorage.setItem("theme", isLight ? "light" : "dark");
    });
    
    searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery ? "block" : "none";
        renderFeed();
    });

    clearSearchBtn.addEventListener("click", () => {
        searchInput.value = "";
        searchQuery = "";
        clearSearchBtn.style.display = "none";
        searchInput.focus();
        renderFeed();
    });

    filterTabs.forEach(tab => {
        tab.addEventListener("click", () => {
            filterTabs.forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            activeFilter = tab.dataset.filter;
            renderFeed();
        });
    });

    dateRangeSelect.addEventListener("change", (e) => {
        dateFilter = e.target.value;
        if (dateFilter === "custom") {
            customDateContainer.style.display = "flex";
        } else {
            customDateContainer.style.display = "none";
            renderFeed();
        }
    });

    applyCustomDateBtn.addEventListener("click", () => {
        customStartDate = startDateInput.value ? new Date(startDateInput.value) : null;
        customEndDate = endDateInput.value ? new Date(endDateInput.value) : null;
        renderFeed();
    });

    sortSelect.addEventListener("change", (e) => {
        sortBy = e.target.value;
        renderFeed();
    });

    resetFiltersBtn.addEventListener("click", () => {
        searchInput.value = "";
        searchQuery = "";
        clearSearchBtn.style.display = "none";
        activeFilter = "all";
        dateFilter = "all";
        dateRangeSelect.value = "all";
        sortBy = "newest";
        sortSelect.value = "newest";
        customDateContainer.style.display = "none";
        startDateInput.value = "";
        endDateInput.value = "";
        customStartDate = null;
        customEndDate = null;
        filterTabs.forEach(t => {
            t.classList.remove("active");
            if (t.dataset.filter === "all") t.classList.add("active");
        });
        renderFeed();
    });

    // Modal Events
    closeModalBtn.addEventListener("click", closeTweetModal);
    cancelTweetBtn.addEventListener("click", closeTweetModal);
    tweetTextarea.addEventListener("input", updateCharCounter);
    
    sendTweetBtn.addEventListener("click", () => {
        if (!selectedNote) return;
        const text = encodeURIComponent(tweetTextarea.value);
        const url = encodeURIComponent(selectedNote.link);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
        window.open(twitterUrl, "_blank", "width=600,height=400");
        closeTweetModal();
    });

    // Close Modal on click outside
    tweetModal.addEventListener("click", (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Core Functions
    async function fetchReleaseNotes() {
        showLoading(true);
        showStatus("Fetching latest release notes from Google Cloud Feed...");
        
        try {
            const response = await fetch("/api/release-notes");
            const data = await response.json();
            
            if (data.success && Array.isArray(data.notes)) {
                releaseNotes = data.notes;
                updateCounts();
                renderFeed();
                showStatus("Release notes updated successfully!", 3000);
            } else {
                throw new Error(data.error || "Failed to load release notes.");
            }
        } catch (error) {
            console.error("Error fetching release notes:", error);
            showStatus(`Error: ${error.message}. Please try again.`, 5000, true);
        } finally {
            showLoading(false);
        }
    }

    function getFilteredNotes() {
        const filtered = releaseNotes.filter(note => {
            const matchesCategory = activeFilter === "all" || 
                note.category.toLowerCase() === activeFilter.toLowerCase();
            
            const matchesSearch = !searchQuery || 
                note.date.toLowerCase().includes(searchQuery) ||
                note.category.toLowerCase().includes(searchQuery) ||
                note.content.toLowerCase().includes(searchQuery);
                
            let matchesDate = true;
            if (dateFilter !== "all") {
                const noteDate = new Date(note.date);
                const now = new Date();
                
                // Clear hours for accurate calendar day differences
                now.setHours(0, 0, 0, 0);
                noteDate.setHours(0, 0, 0, 0);
                
                if (dateFilter === "7") {
                    const diffTime = now - noteDate;
                    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                    matchesDate = diffDays >= 0 && diffDays <= 7;
                } else if (dateFilter === "30") {
                    const diffTime = now - noteDate;
                    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                    matchesDate = diffDays >= 0 && diffDays <= 30;
                } else if (dateFilter === "90") {
                    const diffTime = now - noteDate;
                    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                    matchesDate = diffDays >= 0 && diffDays <= 90;
                } else if (dateFilter === "custom") {
                    if (customStartDate) {
                        const start = new Date(customStartDate);
                        start.setHours(0, 0, 0, 0);
                        matchesDate = matchesDate && (noteDate >= start);
                    }
                    if (customEndDate) {
                        const end = new Date(customEndDate);
                        end.setHours(23, 59, 59, 999);
                        matchesDate = matchesDate && (noteDate <= end);
                    }
                }
            }
                
            return matchesCategory && matchesSearch && matchesDate;
        });

        // Apply Sorting
        if (sortBy === "newest") {
            filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
        } else if (sortBy === "oldest") {
            filtered.sort((a, b) => new Date(a.date) - new Date(b.date));
        } else if (sortBy === "category") {
            filtered.sort((a, b) => {
                const catA = a.category.toLowerCase();
                const catB = b.category.toLowerCase();
                if (catA < catB) return -1;
                if (catA > catB) return 1;
                // sub-sort by date descending
                return new Date(b.date) - new Date(a.date);
            });
        }

        return filtered;
    }

    function renderFeed() {
        notesFeed.innerHTML = "";
        
        const filteredNotes = getFilteredNotes();

        if (filteredNotes.length === 0) {
            emptyState.style.display = "block";
            notesFeed.style.display = "none";
            return;
        }

        emptyState.style.display = "none";
        notesFeed.style.display = "flex";

        filteredNotes.forEach(note => {
            const card = createCardElement(note);
            notesFeed.appendChild(card);
            
            // Check for overflow (after adding to DOM, when height layout is computed)
            const contentDiv = card.querySelector(".card-content");
            const expandBtn = card.querySelector(".expand-btn");
            if (contentDiv.scrollHeight > contentDiv.clientHeight) {
                expandBtn.style.display = "inline-flex";
            } else {
                contentDiv.classList.remove("collapsed");
            }
        });
    }

    function createCardElement(note) {
        const card = document.createElement("article");
        card.className = "release-card animate-in";
        
        const catClass = getCategoryClass(note.category);
        const isShareSupported = !!navigator.share;
        const shareIcon = isShareSupported ? "fa-solid fa-share-nodes" : "fa-brands fa-x-twitter";
        const shareLabel = isShareSupported ? "Share" : "Tweet Update";
        const shareTitle = isShareSupported ? "Share this update" : "Tweet this update";
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge ${catClass}">${note.category}</span>
                    <span class="release-date"><i class="fa-regular fa-calendar"></i> ${note.date}</span>
                </div>
                <button class="share-trigger" title="${shareTitle}">
                    <i class="${shareIcon}"></i>
                </button>
            </div>
            <div class="card-content collapsed">
                ${note.content}
            </div>
            <button class="expand-btn" style="display: none;">
                <span>Read more</span> <i class="fa-solid fa-chevron-down"></i>
            </button>
            <div class="card-footer">
                <button class="btn btn-secondary btn-sm copy-card-btn">
                    <i class="fa-regular fa-copy"></i> <span>Copy</span>
                </button>
                <button class="btn btn-secondary btn-sm tweet-card-btn">
                    <i class="${shareIcon}"></i> <span>${shareLabel}</span>
                </button>
            </div>
        `;

        // Event Listeners for Share/Twitter triggers
        const triggerShare = async () => {
            if (navigator.share) {
                try {
                    const hashtags = generateDynamicHashtags(note);
                    await navigator.share({
                        title: `BigQuery ${note.category} Update`,
                        text: `🚀 BigQuery ${note.category} (${note.date}): ${note.raw_text}${hashtags}`,
                        url: note.link
                    });
                } catch (err) {
                    if (err.name !== "AbortError") {
                        console.error("Navigator share failed, falling back to modal:", err);
                        openTweetModal(note);
                    }
                }
            } else {
                openTweetModal(note);
            }
        };
        card.querySelector(".share-trigger").addEventListener("click", triggerShare);
        card.querySelector(".tweet-card-btn").addEventListener("click", triggerShare);

        // Expand/Collapse Listener
        const contentDiv = card.querySelector(".card-content");
        const expandBtn = card.querySelector(".expand-btn");
        expandBtn.addEventListener("click", () => {
            const isCollapsed = contentDiv.classList.contains("collapsed");
            if (isCollapsed) {
                contentDiv.classList.remove("collapsed");
                expandBtn.innerHTML = `<span>Read less</span> <i class="fa-solid fa-chevron-up"></i>`;
            } else {
                contentDiv.classList.add("collapsed");
                expandBtn.innerHTML = `<span>Read more</span> <i class="fa-solid fa-chevron-down"></i>`;
                card.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
        });

        // Copy button listener
        const copyBtn = card.querySelector(".copy-card-btn");
        copyBtn.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(note.raw_text);
                const originalHtml = copyBtn.innerHTML;
                copyBtn.innerHTML = `<i class="fa-solid fa-check" style="color: var(--color-feature)"></i> <span style="color: var(--color-feature)">Copied!</span>`;
                copyBtn.disabled = true;
                setTimeout(() => {
                    copyBtn.innerHTML = originalHtml;
                    copyBtn.disabled = false;
                }, 2000);
            } catch (err) {
                console.error("Failed to copy text: ", err);
                showStatus("Failed to copy to clipboard", 3000, true);
            }
        });

        return card;
    }

    function updateCounts() {
        const counts = {
            all: releaseNotes.length,
            feature: 0,
            change: 0,
            announcement: 0,
            deprecation: 0
        };

        releaseNotes.forEach(note => {
            const cat = note.category.toLowerCase();
            if (counts.hasOwnProperty(cat)) {
                counts[cat]++;
            }
        });

        document.getElementById("count-all").textContent = counts.all;
        document.getElementById("count-feature").textContent = counts.feature;
        document.getElementById("count-change").textContent = counts.change;
        document.getElementById("count-announcement").textContent = counts.announcement;
        document.getElementById("count-deprecation").textContent = counts.deprecation;
    }

    function generateDynamicHashtags(note) {
        const text = note.raw_text.toLowerCase();
        const tags = ["#BigQuery", "#GoogleCloud"];
        
        if (text.includes("bqml") || text.includes("machine learning") || text.includes("prediction") || text.includes("model")) {
            tags.push("#BQML", "#MachineLearning");
        }
        if (text.includes("vector") || text.includes("embeddings") || text.includes("search")) {
            tags.push("#VectorSearch", "#AI");
        }
        if (text.includes("bi engine") || text.includes("looker") || text.includes("dashboard")) {
            tags.push("#BIEngine", "#Analytics");
        }
        if (text.includes("partition") || text.includes("cluster") || text.includes("performance") || text.includes("optimize")) {
            tags.push("#Performance");
        }
        if (text.includes("security") || text.includes("iam") || text.includes("encryption") || text.includes("access")) {
            tags.push("#Security");
        }
        if (text.includes("sql") || text.includes("query")) {
            tags.push("#SQL");
        }
        if (text.includes("storage") || text.includes("lakehouse") || text.includes("table")) {
            tags.push("#DataLake");
        }
        
        // General fallback tag if we don't have enough specific ones
        if (tags.length <= 2) {
            tags.push("#DataEngineering");
        }
        
        return "\n\n" + [...new Set(tags)].join(" ");
    }

    function openTweetModal(note) {
        selectedNote = note;
        
        // Setup details inside modal preview
        modalBadge.className = `badge ${getCategoryClass(note.category)}`;
        modalBadge.textContent = note.category;
        modalDate.textContent = note.date;
        
        // Strip HTML and show source text snippet
        const snippet = note.raw_text.length > 250 ? 
            note.raw_text.substring(0, 250) + "..." : 
            note.raw_text;
        modalSourceText.textContent = snippet;

        // Auto compose a tweet within character limit (280 characters)
        // Leaving space for url and hashtags
        const hashtags = generateDynamicHashtags(note);
        const maxTweetLength = 280 - note.link.length - hashtags.length - 12; // safety margin
        
        let cleanedContent = note.raw_text;
        if (cleanedContent.length > maxTweetLength) {
            cleanedContent = cleanedContent.substring(0, maxTweetLength - 3) + "...";
        }

        const defaultTweet = `🚀 BigQuery ${note.category} (${note.date}): ${cleanedContent}${hashtags}`;
        
        tweetTextarea.value = defaultTweet;
        updateCharCounter();
        
        // Show modal
        tweetModal.style.display = "flex";
        tweetTextarea.focus();
        tweetTextarea.setSelectionRange(0, 0); // Focus start
    }

    function closeTweetModal() {
        tweetModal.style.display = "none";
        selectedNote = null;
    }

    function updateCharCounter() {
        const remaining = 280 - tweetTextarea.value.length;
        charCounter.textContent = remaining;
        
        charCounter.className = "char-counter";
        if (remaining <= 50 && remaining > 10) {
            charCounter.classList.add("warning");
        } else if (remaining <= 10) {
            charCounter.classList.add("danger");
        }
        
        // Disable post button if over limit or empty
        sendTweetBtn.disabled = remaining < 0 || tweetTextarea.value.length === 0;
    }

    // Helper functions
    function getCategoryClass(category) {
        const cat = category.toLowerCase();
        if (cat === "feature") return "badge-feature";
        if (cat === "change") return "badge-change";
        if (cat === "announcement") return "badge-announcement";
        if (cat === "deprecation") return "badge-deprecation";
        return "badge-default";
    }

    function showLoading(isLoading) {
        if (isLoading) {
            refreshIcon.classList.add("spin");
            refreshBtn.disabled = true;
            skeletonLoader.style.display = "flex";
            notesFeed.style.display = "none";
            emptyState.style.display = "none";
        } else {
            refreshIcon.classList.remove("spin");
            refreshBtn.disabled = false;
            skeletonLoader.style.display = "none";
        }
    }

    function showStatus(message, duration = 0, isError = false) {
        statusText.textContent = message;
        statusMessage.style.display = "flex";
        
        statusMessage.style.backgroundColor = isError ? "rgba(239, 68, 68, 0.15)" : "rgba(59, 130, 246, 0.15)";
        statusMessage.style.borderColor = isError ? "rgba(239, 68, 68, 0.2)" : "rgba(59, 130, 246, 0.2)";
        statusMessage.style.color = isError ? "#fca5a5" : "#93c5fd";
        
        const icon = statusMessage.querySelector("i");
        icon.className = isError ? "fa-solid fa-triangle-exclamation" : "fa-solid fa-circle-info";

        if (duration > 0) {
            setTimeout(() => {
                statusMessage.style.display = "none";
            }, duration);
        }
    }

    function exportToCSV() {
        const filteredNotes = getFilteredNotes();

        if (filteredNotes.length === 0) {
            showStatus("No updates found to export.", 3000, true);
            return;
        }

        // CSV Header
        let csvContent = "Date,Category,Content,Link\n";

        // CSV Rows
        filteredNotes.forEach(note => {
            // Escape double quotes and wrap values in quotes
            const date = `"${note.date.replace(/"/g, '""')}"`;
            const category = `"${note.category.replace(/"/g, '""')}"`;
            const content = `"${note.raw_text.replace(/"/g, '""')}"`;
            const link = `"${note.link.replace(/"/g, '""')}"`;
            
            csvContent += `${date},${category},${content},${link}\n`;
        });

        // Create file blob and download
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `bigquery_release_notes_${activeFilter}_${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showStatus(`Exported ${filteredNotes.length} updates to CSV!`, 3000);
    }
});
