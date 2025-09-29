# Canvas to Google Calendar Importer

A web application that allows you to import events from Canvas LMS ICS files into your Google Calendar with drag-and-drop functionality.

## Features

- **Canvas ICS Import**: Parse Canvas-generated ICS files from URLs
- **Google Calendar Integration**: Sign in with Google and view your calendar events
- **Drag & Drop**: Drag events from the parsed ICS file to your Google Calendar
- **Modern UI**: Beautiful, responsive interface with smooth animations
- **Real-time Updates**: See your calendar events update in real-time

## Setup Instructions

### Prerequisites

- Python 3.7 or higher
- Google Cloud Console account
- Canvas LMS access (for ICS file URLs)

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Google Cloud Console Setup

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google Calendar API
4. Go to "Credentials" and create an OAuth 2.0 Client ID
5. Set the authorized redirect URI to: `http://localhost:5000/callback`
6. Download the credentials JSON file and save it as `client_secret.json` in the project root

### 3. Canvas ICS File URL

To get your Canvas ICS file URL:
1. Log into your Canvas LMS
2. Go to "Calendar" in the left sidebar
3. Look for "Calendar Feed" or "Subscribe to Calendar"
4. Copy the ICS URL (it should look like: `https://your-canvas-instance.instructure.com/feeds/calendars/user_xxx.ics`)

### 4. Run the Application

```bash
python app.py
```

The application will be available at `http://localhost:5000`

## How to Use

1. **Sign in with Google**: Click the "Sign in with Google" button on the right side
2. **Enter Canvas ICS URL**: Paste your Canvas ICS file URL in the input field on the left
3. **Parse Events**: Click "Parse ICS File" to load your Canvas events
4. **Drag & Drop**: Drag events from the left panel to the right panel to add them to your Google Calendar
5. **View Calendar**: Your Google Calendar events will be displayed on the right side

## Project Structure

```
├── app.py                 # Flask backend application
├── requirements.txt       # Python dependencies
├── client_secret.json    # Google OAuth credentials (you need to add this)
├── templates/
│   └── index.html        # Main HTML template
├── static/
│   ├── styles.css        # CSS styles
│   └── script.js         # JavaScript functionality
└── README.md             # This file
```

## API Endpoints

- `GET /` - Main application page
- `POST /parse_ics` - Parse ICS file from URL
- `GET /auth` - Initiate Google OAuth flow
- `GET /callback` - OAuth callback handler
- `POST /add_event` - Add event to Google Calendar
- `GET /get_events` - Get Google Calendar events

## Technologies Used

- **Backend**: Python Flask
- **Frontend**: HTML, CSS, JavaScript
- **APIs**: Google Calendar API
- **Parsing**: icalendar library for ICS files
- **Authentication**: Google OAuth 2.0

## Troubleshooting

### Common Issues

1. **"Not authenticated" error**: Make sure you've completed the Google OAuth flow
2. **ICS parsing fails**: Check that the Canvas ICS URL is correct and accessible
3. **Events not appearing**: Ensure you have the correct Google Calendar permissions

### Getting Canvas ICS URL

If you can't find the Canvas ICS URL:
1. In Canvas, go to your Calendar
2. Look for "Calendar Feed" in the sidebar or settings
3. The URL should end with `.ics`
4. Make sure the URL is publicly accessible (some Canvas instances require authentication)

## Security Notes

- Never commit `client_secret.json` to version control
- The application uses OAuth 2.0 for secure authentication
- All API calls are made server-side for security

## License

This project is open source and available under the MIT License.

