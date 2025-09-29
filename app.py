from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import requests
import icalendar
from datetime import datetime, timedelta
import os
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
import pickle
import json
import urllib3

app = Flask(__name__)
CORS(app)

# Disable SSL warnings and allow HTTP for development
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
os.environ['OAUTHLIB_INSECURE_TRANSPORT'] = '1'

# Google Calendar API configuration
SCOPES = ['https://www.googleapis.com/auth/calendar']
CLIENT_SECRETS_FILE = 'client_secret.json'  # You'll need to download this from Google Cloud Console
REDIRECT_URI = 'http://127.0.0.1:5000/callback'

# Global variable to store credentials
credentials = None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/parse_ics', methods=['POST'])
def parse_ics():
    try:
        data = request.get_json()
        ics_url = data.get('url')
        
        if not ics_url:
            return jsonify({'error': 'No URL provided'}), 400
        
        print(f"Fetching ICS file from: {ics_url}")
        
        # Fetch the ICS file with proper headers and timeout
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        
        response = requests.get(ics_url, headers=headers, timeout=30)
        response.raise_for_status()
        
        print(f"Successfully fetched ICS file, size: {len(response.text)} characters")
        
        # Parse the ICS content
        calendar = icalendar.Calendar.from_ical(response.text)
        events = []
        
        # First, load ALL events from the ICS file
        all_events = []
        print("Loading all events from ICS file...")
        
        for component in calendar.walk():
            if component.name == "VEVENT":
                start_dt = component.get('dtstart')
                if start_dt:
                    start_date = start_dt.dt
                    event_summary = str(component.get('summary', ''))
                    
                    # Handle both datetime and date objects
                    if isinstance(start_date, datetime):
                        event = {
                            'summary': event_summary,
                            'description': str(component.get('description', '')),
                            'location': str(component.get('location', '')),
                            'start': start_date.isoformat(),
                            'end': component.get('dtend').dt.isoformat() if component.get('dtend') else None,
                            'uid': str(component.get('uid', '')),
                            'calendar_name': 'Canvas ICS',
                            'start_datetime': start_date
                        }
                        all_events.append(event)
                        if "Chapter 5" in event_summary or "Daily Quiz #11" in event_summary:
                            print(f"📅 Added datetime event: {event_summary} on {start_date.isoformat()}")
                        else:
                            print(f"📅 Added datetime event: {event_summary} on {start_date.isoformat()}")
                    elif hasattr(start_date, 'date'):  # Handle date objects
                        # Convert date to datetime for comparison
                        start_datetime = datetime.combine(start_date, datetime.min.time())
                        event = {
                            'summary': event_summary,
                            'description': str(component.get('description', '')),
                            'location': str(component.get('location', '')),
                            'start': start_datetime.isoformat(),
                            'end': component.get('dtend').dt.isoformat() if component.get('dtend') else None,
                            'uid': str(component.get('uid', '')),
                            'calendar_name': 'Canvas ICS',
                            'start_datetime': start_datetime
                        }
                        all_events.append(event)
                        if "Chapter 5" in event_summary or "Daily Quiz #11" in event_summary:
                            print(f"📅 Added date event: {event_summary} on {start_datetime.isoformat()}")
                        else:
                            print(f"📅 Added date event: {event_summary} on {start_datetime.isoformat()}")
                    else:
                        # Handle other date types (like date objects that don't have .date() method)
                        print(f"🔧 Handling unknown date type for event: {event_summary} - {type(start_date)}")
                        try:
                            # Try to convert to datetime
                            if hasattr(start_date, 'year') and hasattr(start_date, 'month') and hasattr(start_date, 'day'):
                                start_datetime = datetime.combine(start_date, datetime.min.time())
                                event = {
                                    'summary': event_summary,
                                    'description': str(component.get('description', '')),
                                    'location': str(component.get('location', '')),
                                    'start': start_datetime.isoformat(),
                                    'end': component.get('dtend').dt.isoformat() if component.get('dtend') else None,
                                    'uid': str(component.get('uid', '')),
                                    'calendar_name': 'Canvas ICS',
                                    'start_datetime': start_datetime
                                }
                                all_events.append(event)
                                if "Chapter 5" in event_summary or "Daily Quiz #11" in event_summary:
                                    print(f"📅 Added unknown date event: {event_summary} on {start_datetime.isoformat()}")
                                else:
                                    print(f"📅 Added unknown date event: {event_summary} on {start_datetime.isoformat()}")
                            else:
                                print(f"⚠️ Cannot handle date type for event: {event_summary} - {type(start_date)}")
                        except Exception as e:
                            print(f"⚠️ Error processing date for event: {event_summary} - {e}")
        
        print(f"Total events loaded from ICS file: {len(all_events)}")
        
        # Filter for events in the next 10 days - use date-only comparison for all-day events
        from datetime import timezone, date
        now = datetime.now(timezone.utc)
        today = now.date()
        end_date = today + timedelta(days=10)
        
        print(f"Filtering events for the next 10 days: {today} to {end_date}")
        
        events = []
        for event in all_events:
            event_date = event['start_datetime']
            
            # Handle timezone-aware and timezone-naive datetimes
            if event_date.tzinfo is None:
                # If event is timezone-naive, assume UTC
                event_date = event_date.replace(tzinfo=timezone.utc)
            
            # Convert to date for comparison (ignores time)
            event_date_only = event_date.date()
            
            # Debug: Check for specific events
            if "Chapter 5: Analysis Using Present Worth" in event['summary']:
                print(f"🔍 DEBUG - Found Chapter 5 event:")
                print(f"   Event date: {event_date}")
                print(f"   Event date only: {event_date_only}")
                print(f"   Today: {today}")
                print(f"   End date: {end_date}")
                print(f"   Is today <= event_date_only? {today <= event_date_only}")
                print(f"   Is event_date_only <= end_date? {event_date_only <= end_date}")
                print(f"   Is in range? {today <= event_date_only <= end_date}")
            elif "Daily Quiz #11" in event['summary']:
                print(f"🔍 DEBUG - Found Daily Quiz #11 event:")
                print(f"   Event date: {event_date}")
                print(f"   Event date only: {event_date_only}")
                print(f"   Today: {today}")
                print(f"   End date: {end_date}")
                print(f"   Is today <= event_date_only? {today <= event_date_only}")
                print(f"   Is event_date_only <= end_date? {event_date_only <= end_date}")
                print(f"   Is in range? {today <= event_date_only <= end_date}")
            
            if today <= event_date_only <= end_date:
                # Remove the start_datetime field before returning
                del event['start_datetime']
                events.append(event)
                print(f"✅ Added upcoming event: {event['summary']} on {event_date.strftime('%Y-%m-%d %H:%M:%S %Z')}")
            else:
                print(f"❌ Skipped event (outside 10-day range): {event['summary']} on {event_date.strftime('%Y-%m-%d %H:%M:%S %Z')}")
        
        print(f"Found {len(events)} events in the next 10 days")
        
        return jsonify({'events': events})
        
    except requests.RequestException as e:
        print(f"Request error: {str(e)}")
        return jsonify({'error': f'Error fetching ICS file: {str(e)}'}), 400
    except Exception as e:
        print(f"Parsing error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Error parsing ICS file: {str(e)}'}), 500

@app.route('/test_ics', methods=['POST'])
def test_ics():
    """Test endpoint for debugging ICS parsing"""
    try:
        data = request.get_json()
        ics_url = data.get('url')
        
        if not ics_url:
            return jsonify({'error': 'No URL provided'}), 400
        
        print(f"Testing ICS file from: {ics_url}")
        
        # Fetch the ICS file
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        
        response = requests.get(ics_url, headers=headers, timeout=30)
        print(f"Response status: {response.status_code}")
        print(f"Response headers: {dict(response.headers)}")
        print(f"Response content length: {len(response.text)}")
        print(f"First 500 characters: {response.text[:500]}")
        
        # Try to parse
        calendar = icalendar.Calendar.from_ical(response.text)
        print(f"Calendar parsed successfully")
        
        # Count events
        event_count = 0
        for component in calendar.walk():
            if component.name == "VEVENT":
                event_count += 1
                print(f"Event {event_count}: {component.get('summary', 'No title')}")
        
        return jsonify({
            'status': 'success',
            'event_count': event_count,
            'content_length': len(response.text),
            'first_500_chars': response.text[:500]
        })
        
    except Exception as e:
        print(f"Test error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Test failed: {str(e)}'}), 500

@app.route('/debug_dates')
def debug_dates():
    """Debug endpoint to check current dates"""
    now = datetime.utcnow()
    end_date = now + timedelta(days=10)
    extended_end_date = now + timedelta(days=30)
    
    return jsonify({
        'current_date': now.isoformat(),
        'current_date_formatted': now.strftime('%Y-%m-%d %H:%M:%S'),
        'end_date_10_days': end_date.isoformat(),
        'end_date_30_days': extended_end_date.isoformat(),
        'timezone': str(now.tzinfo)
    })

@app.route('/auth')
def authorize():
    """Redirect to Google OAuth consent screen"""
    flow = Flow.from_client_secrets_file(
        CLIENT_SECRETS_FILE,
        scopes=SCOPES,
        redirect_uri=REDIRECT_URI
    )
    flow.redirect_uri = REDIRECT_URI
    
    authorization_url, state = flow.authorization_url(
        access_type='offline',
        include_granted_scopes='true'
    )
    
    return jsonify({'auth_url': authorization_url})

@app.route('/callback')
def oauth2callback():
    """Handle the OAuth callback"""
    global credentials
    
    flow = Flow.from_client_secrets_file(
        CLIENT_SECRETS_FILE,
        scopes=SCOPES,
        redirect_uri=REDIRECT_URI
    )
    flow.redirect_uri = REDIRECT_URI
    
    flow.fetch_token(authorization_response=request.url)
    
    credentials = flow.credentials
    
    # Save credentials for future use
    with open('token.pickle', 'wb') as token:
        pickle.dump(credentials, token)
    
    return jsonify({
        'status': 'success', 
        'message': 'Successfully authenticated with Google Calendar. You can now import and manage your calendar events.'
    })

@app.route('/add_event', methods=['POST'])
def add_event():
    """Add an event to Google Calendar"""
    global credentials
    
    if not credentials:
        return jsonify({'error': 'Not authenticated'}), 401
    
    try:
        data = request.get_json()
        
        # Build the calendar service
        service = build('calendar', 'v3', credentials=credentials)
        
        # Create the event
        event = {
            'summary': data.get('summary', 'Untitled Event'),
            'description': data.get('description', ''),
            'location': data.get('location', ''),
            'start': {
                'dateTime': data.get('start'),
                'timeZone': 'America/New_York',  # Adjust as needed
            },
            'end': {
                'dateTime': data.get('end'),
                'timeZone': 'America/New_York',  # Adjust as needed
            },
        }
        
        # Insert the event
        created_event = service.events().insert(calendarId='primary', body=event).execute()
        
        return jsonify({
            'status': 'success',
            'event_id': created_event.get('id'),
            'message': 'Event created successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Error creating event: {str(e)}'}), 500

@app.route('/get_events')
def get_events():
    """Get events from all Google Calendars"""
    global credentials
    
    if not credentials:
        return jsonify({'error': 'Not authenticated'}), 401
    
    try:
        service = build('calendar', 'v3', credentials=credentials)
        
        # First, get all calendar lists
        calendar_list = service.calendarList().list().execute()
        calendars = calendar_list.get('items', [])
        
        # Get events from all calendars (next 10 days only)
        now = datetime.utcnow()
        end_date = now + timedelta(days=10)
        now_iso = now.isoformat() + 'Z'
        end_iso = end_date.isoformat() + 'Z'
        all_events = []
        
        # Sort calendars by priority: primary first, then owned calendars
        calendars.sort(key=lambda x: (not x.get('primary', False), x.get('accessRole', '') != 'owner'))
        
        print(f"Found {len(calendars)} calendars total")
        
        for calendar in calendars:
            calendar_id = calendar['id']
            calendar_name = calendar.get('summary', 'Unknown Calendar')
            access_role = calendar.get('accessRole', '')
            is_primary = calendar.get('primary', False)
            
            # Skip holiday calendars and other non-personal calendars
            if (calendar_name.lower().find('holiday') != -1 or 
                calendar_name.lower().find('observance') != -1 or
                calendar_name.lower().find('birthday') != -1 or
                calendar_id.startswith('#') or  # Skip special calendars like holidays
                access_role == 'freeBusyReader'):  # Skip read-only calendars
                print(f"Skipping calendar: {calendar_name} (type: {access_role})")
                continue
            
            # Prioritize primary calendar and calendars you own
            if not (is_primary or access_role in ['owner', 'writer']):
                print(f"Skipping calendar: {calendar_name} (access: {access_role})")
                continue
                
            try:
                events_result = service.events().list(
                    calendarId=calendar_id,
                    timeMin=now_iso,
                    timeMax=end_iso,
                    maxResults=50,
                    singleEvents=True,
                    orderBy='startTime'
                ).execute()
                
                events = events_result.get('items', [])
                print(f"Found {len(events)} events in calendar: {calendar_name}")
                
                for event in events:
                    # Skip all-day events and holidays
                    if (event.get('start', {}).get('date') or  # All-day event
                        event.get('summary', '').lower().find('holiday') != -1):
                        continue
                        
                    formatted_event = {
                        'id': event.get('id'),
                        'summary': event.get('summary', 'Untitled Event'),
                        'description': event.get('description', ''),
                        'location': event.get('location', ''),
                        'start': event.get('start', {}).get('dateTime', ''),
                        'end': event.get('end', {}).get('dateTime', ''),
                        'calendar_name': calendar_name,
                        'calendar_id': calendar_id
                    }
                    all_events.append(formatted_event)
                    
            except Exception as e:
                print(f"Error fetching events from calendar {calendar_name}: {str(e)}")
                continue
        
        # If no events found, try to get events from primary calendar specifically
        if not all_events:
            print("No events found in personal calendars, trying primary calendar...")
            try:
                primary_events = service.events().list(
                    calendarId='primary',
                    timeMin=now_iso,
                    timeMax=end_iso,
                    maxResults=20,
                    singleEvents=True,
                    orderBy='startTime'
                ).execute()
                
                events = primary_events.get('items', [])
                print(f"Found {len(events)} events in primary calendar")
                
                for event in events:
                    if not event.get('start', {}).get('date'):  # Skip all-day events
                        formatted_event = {
                            'id': event.get('id'),
                            'summary': event.get('summary', 'Untitled Event'),
                            'description': event.get('description', ''),
                            'location': event.get('location', ''),
                            'start': event.get('start', {}).get('dateTime', ''),
                            'end': event.get('end', {}).get('dateTime', ''),
                            'calendar_name': 'Primary Calendar',
                            'calendar_id': 'primary'
                        }
                        all_events.append(formatted_event)
            except Exception as e:
                print(f"Error fetching from primary calendar: {str(e)}")
        
        # Sort all events by start time
        all_events.sort(key=lambda x: x.get('start', ''))
        
        # Limit to 20 most recent events
        formatted_events = all_events[:20]
        
        print(f"Returning {len(formatted_events)} events")
        return jsonify({'events': formatted_events})
        
    except Exception as e:
        return jsonify({'error': f'Error fetching events: {str(e)}'}), 500

@app.route('/update_event', methods=['POST'])
def update_event():
    """Update an existing Google Calendar event"""
    global credentials
    
    if not credentials:
        return jsonify({'error': 'Not authenticated'}), 401
    
    try:
        data = request.get_json()
        
        # Build the calendar service
        service = build('calendar', 'v3', credentials=credentials)
        
        # Update the event
        updated_event = {
            'summary': data.get('summary', 'Untitled Event'),
            'description': data.get('description', ''),
            'location': data.get('location', ''),
            'start': {
                'dateTime': data.get('start'),
                'timeZone': 'America/New_York',  # Adjust as needed
            },
            'end': {
                'dateTime': data.get('end'),
                'timeZone': 'America/New_York',  # Adjust as needed
            },
        }
        
        print(f"Updating event {data.get('id')} to start: {data.get('start')}, end: {data.get('end')}")
        
        # Update the event
        updated = service.events().update(
            calendarId=data.get('calendar_id', 'primary'),
            eventId=data.get('id'),
            body=updated_event
        ).execute()
        
        return jsonify({
            'status': 'success',
            'event_id': updated.get('id'),
            'message': 'Event updated successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Error updating event: {str(e)}'}), 500

@app.route('/delete_event', methods=['POST'])
def delete_event():
    """Delete an event from Google Calendar"""
    global credentials
    
    if not credentials:
        return jsonify({'error': 'Not authenticated'}), 401
    
    try:
        data = request.get_json()
        
        # Build the calendar service
        service = build('calendar', 'v3', credentials=credentials)
        
        # Delete the event
        service.events().delete(
            calendarId=data.get('calendar_id', 'primary'),
            eventId=data.get('id')
        ).execute()
        
        return jsonify({
            'status': 'success',
            'message': 'Event deleted successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Error deleting event: {str(e)}'}), 500

@app.route('/get_calendars')
def get_calendars():
    """Get list of all calendars for debugging"""
    global credentials
    
    if not credentials:
        return jsonify({'error': 'Not authenticated'}), 401
    
    try:
        service = build('calendar', 'v3', credentials=credentials)
        calendar_list = service.calendarList().list().execute()
        calendars = calendar_list.get('items', [])
        
        calendar_info = []
        for calendar in calendars:
            calendar_info.append({
                'id': calendar.get('id'),
                'summary': calendar.get('summary', 'Unknown'),
                'access_role': calendar.get('accessRole', 'Unknown'),
                'primary': calendar.get('primary', False)
            })
        
        return jsonify({'calendars': calendar_info})
        
    except Exception as e:
        return jsonify({'error': f'Error fetching calendars: {str(e)}'}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)

