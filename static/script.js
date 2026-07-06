document.addEventListener("DOMContentLoaded", () => {
    // App State
    let releaseNotes = [];
    let activeFilter = "all";
    let searchQuery = "";
    let selectedNote = null;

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

    resetFiltersBtn.addEventListener("click", () => {
        searchInput.value = "";
        searchQuery = "";
        clearSearchBtn.style.display = "none";
        activeFilter = "all";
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

    function renderFeed() {
        notesFeed.innerHTML = "";
        
        // Filter Notes
        const filteredNotes = releaseNotes.filter(note => {
            const matchesCategory = activeFilter === "all" || 
                note.category.toLowerCase() === activeFilter.toLowerCase();
            
            const matchesSearch = !searchQuery || 
                note.date.toLowerCase().includes(searchQuery) ||
                note.category.toLowerCase().includes(searchQuery) ||
                note.content.toLowerCase().includes(searchQuery);
                
            return matchesCategory && matchesSearch;
        });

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
        });
    }

    function createCardElement(note) {
        const card = document.createElement("article");
        card.className = "release-card animate-in";
        
        const catClass = getCategoryClass(note.category);
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge ${catClass}">${note.category}</span>
                    <span class="release-date"><i class="fa-regular fa-calendar"></i> ${note.date}</span>
                </div>
                <button class="share-trigger" title="Tweet this update">
                    <i class="fa-brands fa-x-twitter"></i>
                </button>
            </div>
            <div class="card-content">
                ${note.content}
            </div>
            <div class="card-footer">
                <button class="btn btn-secondary btn-sm copy-card-btn">
                    <i class="fa-regular fa-copy"></i> <span>Copy</span>
                </button>
                <button class="btn btn-secondary btn-sm tweet-card-btn">
                    <i class="fa-brands fa-x-twitter"></i> <span>Tweet Update</span>
                </button>
            </div>
        `;

        // Event Listeners for Twitter Composer triggers
        const triggerShare = () => openTweetModal(note);
        card.querySelector(".share-trigger").addEventListener("click", triggerShare);
        card.querySelector(".tweet-card-btn").addEventListener("click", triggerShare);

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
        const hashtags = "\n\n#BigQuery #GoogleCloud";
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
        // Get currently filtered notes
        const filteredNotes = releaseNotes.filter(note => {
            const matchesCategory = activeFilter === "all" || 
                note.category.toLowerCase() === activeFilter.toLowerCase();
            
            const matchesSearch = !searchQuery || 
                note.date.toLowerCase().includes(searchQuery) ||
                note.category.toLowerCase().includes(searchQuery) ||
                note.content.toLowerCase().includes(searchQuery);
                
            return matchesCategory && matchesSearch;
        });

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
