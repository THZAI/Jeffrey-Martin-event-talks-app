import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
import re

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
ATOM_NAMESPACE = {"atom": "http://www.w3.org/2005/Atom"}

def parse_release_notes():
    try:
        # Fetch the XML feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
        
        # Parse the XML
        root = ET.fromstring(xml_data)
        entries = []
        
        for entry in root.findall("atom:entry", ATOM_NAMESPACE):
            title = entry.find("atom:title", ATOM_NAMESPACE)
            title_text = title.text if title is not None else "Unknown Date"
            
            updated = entry.find("atom:updated", ATOM_NAMESPACE)
            updated_text = updated.text if updated is not None else ""
            
            entry_id = entry.find("atom:id", ATOM_NAMESPACE)
            id_text = entry_id.text if entry_id is not None else ""
            
            # Find the link alternate href
            link_href = ""
            for link in entry.findall("atom:link", ATOM_NAMESPACE):
                if link.get("rel") == "alternate":
                    link_href = link.get("href")
                    break
            if not link_href and entry.find("atom:link", ATOM_NAMESPACE) is not None:
                link_href = entry.find("atom:link", ATOM_NAMESPACE).get("href", "")
            
            content = entry.find("atom:content", ATOM_NAMESPACE)
            content_html = content.text if content is not None else ""
            
            # Extract notes/updates inside a single entry
            # Each entry can contain multiple <h3> headings (e.g. <h3>Feature</h3>, <h3>Change</h3>)
            # and following paragraphs. Let's split them to make them individual items if needed,
            # or keep them grouped but categorize them.
            # To provide a cleaner experience, let's parse individual changes out of the content_html.
            sub_entries = parse_content_html(content_html, title_text, link_href, id_text)
            entries.extend(sub_entries)
            
        return entries, None
    except Exception as e:
        return [], str(e)

def parse_content_html(html, date, base_link, entry_id):
    """
    Parses the CDATA HTML of the Atom feed entry.
    Splits the content by h3 tags so we can render individual release note items
    with their specific category (Feature, Change, Deprecation, etc.).
    """
    if not html:
        return []
    
    # We want to match <h3>(Category)</h3> followed by content until the next <h3> or end.
    # A simple regex split or finditer can work.
    pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL | re.IGNORECASE)
    matches = list(pattern.finditer(html))
    
    sub_entries = []
    
    if not matches:
        # Fallback if no <h3> is found
        sub_entries.append({
            "id": entry_id,
            "date": date,
            "category": "Update",
            "content": html,
            "link": base_link,
            "raw_text": clean_html_for_tweet(html)
        })
        return sub_entries
    
    for i, match in enumerate(matches):
        category = match.group(1).strip()
        content = match.group(2).strip()
        sub_id = f"{entry_id}_{i}"
        
        # Build a cleaner link if possible, pointing to the heading ID
        link = base_link
        if category:
            # e.g., #July_01_2026
            heading_slug = category.lower().replace(" ", "_")
            # We keep the base link or append the category if desired
        
        sub_entries.append({
            "id": sub_id,
            "date": date,
            "category": category,
            "content": content,
            "link": link,
            "raw_text": clean_html_for_tweet(content)
        })
        
    return sub_entries

def clean_html_for_tweet(html_content):
    # Remove HTML tags to get plain text for Twitter share
    text = re.sub(r'<[^>]+>', '', html_content)
    # Replace multiple whitespaces/newlines with a single space
    text = re.sub(r'\s+', ' ', text).strip()
    return text

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    notes, error = parse_release_notes()
    if error:
        return jsonify({"success": False, "error": error}), 500
    return jsonify({"success": True, "notes": notes})

if __name__ == "__main__":
    app.run(debug=False, port=5000)
