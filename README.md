# BigQuery Release Notes Explorer

An interactive web application to explore, search, filter, and share Google Cloud BigQuery release updates. The application fetches data in real-time from the official Google Cloud BigQuery Release Notes RSS/Atom feed and displays them in a clean, categorized format.

## Features
- **Real-Time Feed Synchronization**: Live updates fetched directly from the official Google Cloud BigQuery Atom feed.
- **Granular Classification**: Aggregated daily updates are automatically split and categorized under specific tags: `Features`, `Changes`, `Announcements`, and `Deprecations`.
- **Instant Search & Filter**: Search updates instantly by keywords and filter by change category.
- **Social Media Share Composer**: Formats and cleans HTML code into ready-to-post text for sharing updates on social platforms (e.g. X/Twitter).
- **Export to CSV**: Export the current filtered selection of release notes directly to a `.csv` file.
- **Theme Customization**: Toggle between beautiful dark and light mode layouts (saves preference locally).

## Project Structure
```
bq-releases-notes/
├── app.py              # Flask server and XML processing backend
├── requirements.txt    # Python dependencies
├── static/
│   ├── script.js       # Front-end API consumption, filtering, and event handlers
│   └── style.css       # Layout styles (glassmorphism UI & responsive design)
├── templates/
│   └── index.html      # Main page template containing interactive layout and modal overlay
└── venv/               # Virtual environment directory (optional)
```

## Getting Started

### Prerequisites
- Python 3.8 or higher installed on your system.

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/THZAI/Jeffrey-Martin-event-talks-app.git
   cd bq-releases-notes
   ```

2. Set up a Python virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```

### Running the Application
Start the Flask development server:
```bash
python app.py
```

The application will launch locally at `http://127.0.0.1:5000`. Open this address in your web browser to explore.
