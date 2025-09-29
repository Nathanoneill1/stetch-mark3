# Canvas to Google Calendar Importer

A web application that allows you to import Canvas calendar events into your Google Calendar with drag-and-drop functionality.

## Features

- 📅 Parse ICS files from Canvas LMS
- 🔄 Drag and drop events to Google Calendar
- 🎨 Apple-inspired clean UI/UX
- 🔐 Google OAuth authentication
- 📱 Responsive design

## Setup Instructions

### 1. Clone the Repository
```bash
git clone https://github.com/Nathanoneill1/stetch-mark3.git
cd stetch-mark3
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Google OAuth Setup
1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google Calendar API
4. Create OAuth 2.0 credentials
5. Copy the credentials to `client_secret.json` (use `client_secret_template.json` as a template)

### 4. Run the Application
```bash
python app.py
```

The application will be available at `http://localhost:5000`

## Usage

1. **Sign in with Google** - Click the "Sign in with Google" button
2. **Import Canvas Events** - Enter your Canvas ICS feed URL and click "Parse ICS File"
3. **Drag and Drop** - Drag events from the left panel to your Google Calendar on the right
4. **Manage Events** - Add, edit, or delete events directly in the calendar view

## File Structure

```
├── app.py                    # Flask backend
├── requirements.txt          # Python dependencies
├── client_secret_template.json # OAuth template (safe for git)
├── client_secret.json       # OAuth credentials (ignored by git)
├── static/
│   ├── script.js           # Frontend JavaScript
│   └── styles.css          # Styling
└── templates/
    └── index.html          # Main HTML template
```

## Security Notes

- `client_secret.json` contains sensitive OAuth credentials and is ignored by git
- `token.pickle` stores user authentication tokens and is ignored by git
- Always use the template file for sharing credentials

## Troubleshooting

### Drag and Drop Not Working
1. Check browser console for error messages
2. Ensure you're signed in to Google
3. Verify ICS file parsing was successful

### OAuth Issues
1. Check that `client_secret.json` is properly configured
2. Verify redirect URIs in Google Cloud Console
3. Clear browser cache and cookies

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is open source and available under the MIT License.