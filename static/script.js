// Application state
let isAuthenticated = false;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
    checkAuthenticationStatus();
    initializeViewSelector();
});

// Setup event listeners
function setupEventListeners() {
    // Parse ICS button
    document.getElementById('parse-ics').addEventListener('click', parseICSFile);
    
    // Test ICS button
    document.getElementById('test-ics').addEventListener('click', testICSFile);
    
    // Debug dates button
    document.getElementById('debug-dates').addEventListener('click', debugDates);
    
    // Authentication button
    document.getElementById('auth-button').addEventListener('click', authenticateWithGoogle);
    
    // Sign out button
    document.getElementById('sign-out').addEventListener('click', signOut);
    
    // Event modal buttons
    document.getElementById('add-event-btn').addEventListener('click', openAddEventModal);
    document.getElementById('close-modal').addEventListener('click', closeEventModal);
    document.getElementById('cancel-event').addEventListener('click', closeEventModal);
    document.getElementById('delete-event').addEventListener('click', deleteCurrentEvent);
    document.getElementById('event-form').addEventListener('submit', handleEventSubmit);
    
    // View selector buttons
    document.querySelectorAll('.view-option').forEach(button => {
        button.addEventListener('click', handleViewChange);
    });
    
    // Close modal when clicking outside
    document.getElementById('event-modal').addEventListener('click', function(e) {
        if (e.target === this) {
            closeEventModal();
        }
    });
    
    // Drag and drop functionality
    setupDragAndDrop();
}

// Check if user is already authenticated
async function checkAuthenticationStatus() {
    try {
        const response = await fetch('/get_events');
        if (response.ok) {
            isAuthenticated = true;
            updateAuthUI(true);
            loadCalendarEvents();
            showNotification('Successfully connected to Google Calendar!', 'success');
        } else {
            updateAuthUI(false);
        }
    } catch (error) {
        console.log('Not authenticated');
        updateAuthUI(false);
    }
}

// Update authentication UI
function updateAuthUI(authenticated) {
    const authButton = document.getElementById('auth-button');
    const userInfo = document.getElementById('user-info');
    const signOutButton = document.getElementById('sign-out');
    
    if (authenticated) {
        authButton.style.display = 'none';
        userInfo.style.display = 'block';
        signOutButton.style.display = 'flex';
    } else {
        authButton.style.display = 'block';
        userInfo.style.display = 'none';
        signOutButton.style.display = 'none';
    }
}

// Authenticate with Google
async function authenticateWithGoogle() {
    const authButton = document.getElementById('auth-button');
    const originalText = authButton.textContent;
    
    try {
        authButton.textContent = 'Connecting to Google...';
        authButton.disabled = true;
        
        const response = await fetch('/auth');
        const data = await response.json();
        
        if (data.auth_url) {
            // Open Google OAuth in a new window
            const authWindow = window.open(data.auth_url, 'google-auth', 'width=500,height=600');
            
            // Listen for the window to close
            const checkClosed = setInterval(() => {
                if (authWindow.closed) {
                    clearInterval(checkClosed);
                    checkAuthenticationStatus();
                }
            }, 1000);
        }
    } catch (error) {
        console.error('Authentication error:', error);
        showNotification('Error connecting to Google. Please try again.', 'error');
    } finally {
        authButton.textContent = originalText;
        authButton.disabled = false;
    }
}

// Sign out
async function signOut() {
    try {
        // For now, we'll just update the UI
        // In a production app, you'd want to revoke the token
        isAuthenticated = false;
        updateAuthUI(false);
        document.getElementById('calendar-view').innerHTML = '<div class="empty-state">Please sign in to view your calendar events</div>';
    } catch (error) {
        console.error('Sign out error:', error);
    }
}

// Parse ICS file from URL
async function parseICSFile() {
    const icsUrl = document.getElementById('ics-url').value.trim();
    
    if (!icsUrl) {
        alert('Please enter a valid ICS file URL');
        return;
    }
    
    const parseButton = document.getElementById('parse-ics');
    const originalText = parseButton.textContent;
    parseButton.innerHTML = '<span class="loading"></span> Parsing...';
    parseButton.disabled = true;
    
    try {
        const response = await fetch('/parse_ics', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: icsUrl })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            if (data.events && data.events.length > 0) {
                displayParsedEvents(data.events);
                showNotification(`Successfully parsed ${data.events.length} events from ICS file`, 'success');
            } else {
                displayParsedEvents([]);
                showNotification('No events found in the next 10 days from this ICS file', 'info');
            }
        } else {
            throw new Error(data.error || 'Error parsing ICS file');
        }
        
    } catch (error) {
        console.error('Error parsing ICS file:', error);
        showNotification('Error fetching or parsing the ICS file. Please check the URL and try again.', 'error');
        document.getElementById('parsed-events').innerHTML = '<div class="empty-state">Error loading events. Please check the URL and try again.</div>';
    } finally {
        parseButton.textContent = originalText;
        parseButton.disabled = false;
    }
}

// Test ICS file
async function testICSFile() {
    const icsUrl = document.getElementById('ics-url').value.trim();
    
    if (!icsUrl) {
        alert('Please enter a valid ICS file URL');
        return;
    }
    
    const testButton = document.getElementById('test-ics');
    const originalText = testButton.textContent;
    testButton.textContent = 'Testing...';
    testButton.disabled = true;
    
    try {
        const response = await fetch('/test_ics', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: icsUrl })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification(`Test successful! Found ${data.event_count} events. Content length: ${data.content_length} characters`, 'success');
            console.log('Test results:', data);
        } else {
            throw new Error(data.error || 'Test failed');
        }
        
    } catch (error) {
        console.error('Test error:', error);
        showNotification('Test failed: ' + error.message, 'error');
    } finally {
        testButton.textContent = originalText;
        testButton.disabled = false;
    }
}

// Debug dates
async function debugDates() {
    try {
        const response = await fetch('/debug_dates');
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Debug info loaded - check console', 'info');
            console.log('Debug Dates:', data);
            alert(`Current Date: ${data.current_date_formatted}\n10-day range: ${data.current_date} to ${data.end_date_10_days}\n30-day range: ${data.current_date} to ${data.end_date_30_days}`);
        } else {
            throw new Error('Debug failed');
        }
    } catch (error) {
        console.error('Debug error:', error);
        showNotification('Debug failed: ' + error.message, 'error');
    }
}

// Display parsed events
function displayParsedEvents(events) {
    const container = document.getElementById('parsed-events');
    const eventsCount = document.getElementById('events-count');
    const leftPanel = document.querySelector('.left-panel');
    
    if (events.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📅</div>
                <h4>No events found</h4>
                <p>No events found in the ICS file for the next 10 days</p>
            </div>
        `;
        eventsCount.style.display = 'none';
        // Reset layout to original order
        resetLayoutOrder();
        return;
    }
    
    // Update events count
    eventsCount.querySelector('.count-badge').textContent = events.length;
    eventsCount.style.display = 'flex';
    
    // Store events in a global variable for drag and drop
    window.parsedEvents = events.map(event => {
        return {
            summary: event.summary || 'Untitled Event',
            description: event.description || '',
            location: event.location || '',
            start: event.start,
            end: event.end,
            calendar_name: event.calendar_name || 'Canvas ICS',
            uid: event.uid || ''
        };
    });
    
    console.log('📦 Stored events for drag and drop:', window.parsedEvents);
    console.log('📦 Number of events stored:', window.parsedEvents.length);
    
    container.innerHTML = window.parsedEvents.map((eventData, index) => {
        return `
            <div class="event-item" draggable="true" data-event-index="${index}" title="${eventData.description}">
                <div class="event-title">${eventData.summary}</div>
                <div class="event-details">
                    <div class="event-date">${formatEventDate(eventData.start)} - ${formatEventDate(eventData.end)}</div>
                    ${eventData.location ? `<div>📍 ${eventData.location}</div>` : ''}
                </div>
                <div class="event-description-tooltip" style="display: none;">
                    ${eventData.description || 'No description'}
                </div>
            </div>
        `;
    }).join('');
    
    // Add drag event listeners to parsed events
    const eventItems = container.querySelectorAll('.event-item');
    console.log('🎯 Found event items:', eventItems.length);
    
    eventItems.forEach((item, index) => {
        console.log(`🎯 Setting up drag for event item ${index} with index:`, item.dataset.eventIndex);
        console.log(`🎯 Item element:`, item);
        console.log(`🎯 Item classes:`, item.classList.toString());
        console.log(`🎯 Item draggable:`, item.draggable);
        
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragend', handleDragEnd);
        
        // Test if the event listener was added
        console.log(`🎯 Event listeners added to item ${index}`);
    });
    
    // Also use event delegation as a backup
    container.addEventListener('dragstart', function(e) {
        console.log('🎯 Container drag start detected on:', e.target);
        if (e.target.classList.contains('event-item')) {
            console.log('🎯 Container calling handleDragStart');
            handleDragStart(e);
        }
    });
    
    container.addEventListener('dragend', function(e) {
        console.log('🎯 Container drag end detected on:', e.target);
        if (e.target.classList.contains('event-item')) {
            console.log('🎯 Container calling handleDragEnd');
            handleDragEnd(e);
        }
    });
    
    // Test function to verify event data
    console.log('📊 All event items created:', container.querySelectorAll('.event-item').length);
    console.log('📊 Stored events count:', window.parsedEvents.length);
    
    // Add a test button to manually test drag
    const testButton = document.createElement('button');
    testButton.textContent = 'Test Drag';
    testButton.style.cssText = 'position: fixed; top: 10px; right: 10px; z-index: 9999; background: red; color: white; padding: 10px;';
    testButton.onclick = function() {
        console.log('🧪 TEST: Manual drag test triggered');
        const firstEvent = container.querySelector('.event-item');
        if (firstEvent) {
            console.log('🧪 TEST: Found first event item:', firstEvent);
            console.log('🧪 TEST: Event index:', firstEvent.dataset.eventIndex);
            console.log('🧪 TEST: Stored events:', window.parsedEvents);
            
            // Simulate drag start
            const dragEvent = new DragEvent('dragstart', {
                bubbles: true,
                cancelable: true,
                dataTransfer: new DataTransfer()
            });
            firstEvent.dispatchEvent(dragEvent);
        } else {
            console.log('🧪 TEST: No event items found');
        }
    };
    document.body.appendChild(testButton);
    
    // Add a test drop area
    const testDropArea = document.createElement('div');
    testDropArea.textContent = 'Test Drop Area';
    testDropArea.style.cssText = 'position: fixed; top: 50px; right: 10px; z-index: 9999; background: blue; color: white; padding: 10px; width: 100px; height: 50px;';
    testDropArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        console.log('🧪 TEST: Drop area dragover');
    });
    testDropArea.addEventListener('drop', function(e) {
        e.preventDefault();
        console.log('🧪 TEST: Drop area drop event');
        console.log('🧪 TEST: Data transfer types:', e.dataTransfer.types);
        console.log('🧪 TEST: Event index:', e.dataTransfer.getData('text/plain'));
        console.log('🧪 TEST: Event type:', e.dataTransfer.getData('text/event-type'));
    });
    document.body.appendChild(testDropArea);
    
    // Reorder layout: move upload section below events
    reorderLayoutForEvents();
}

// Reorder layout when events are loaded
function reorderLayoutForEvents() {
    const leftPanel = document.querySelector('.left-panel');
    const uploadSection = document.querySelector('.upload-section');
    const eventsSection = document.querySelector('.events-section');
    
    // Move events section above upload section
    leftPanel.insertBefore(eventsSection, uploadSection);
    
    // Add visual indicator that layout has changed
    uploadSection.classList.add('moved-below');
}

// Reset layout to original order
function resetLayoutOrder() {
    const leftPanel = document.querySelector('.left-panel');
    const uploadSection = document.querySelector('.upload-section');
    const eventsSection = document.querySelector('.events-section');
    
    // Move upload section back to original position
    leftPanel.insertBefore(uploadSection, eventsSection);
    
    // Remove visual indicator
    uploadSection.classList.remove('moved-below');
}

// Format event date for display
function formatEventDate(dateString) {
    if (!dateString) return 'No date';
    
    try {
        const date = new Date(dateString);
        const options = {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        
        return date.toLocaleDateString('en-US', options);
    } catch (error) {
        return dateString;
    }
}

// Setup drag and drop functionality
function setupDragAndDrop() {
    console.log('🔧 Setting up drag and drop functionality...');
    
    // Setup for calendar days (when they exist)
    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('drop', handleDrop);
    document.addEventListener('dragenter', handleDragEnter);
    document.addEventListener('dragleave', handleDragLeave);
    
    // Global drag start listener as backup
    document.addEventListener('dragstart', function(e) {
        console.log('🌍 Global drag start detected on:', e.target);
        console.log('🌍 Target classes:', e.target.classList.toString());
        if (e.target.classList.contains('event-item')) {
            console.log('🌍 Event item detected, calling handleDragStart');
            handleDragStart(e);
        } else {
            console.log('🌍 Not an event item, ignoring');
        }
    });
    
    // Setup for time slots specifically
    document.addEventListener('dragover', function(e) {
        if (e.target.classList.contains('time-slot') || e.target.classList.contains('hour-slot')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        }
    });
    
    console.log('✅ Drag and drop setup complete');
}

// Drag start handler
function handleDragStart(e) {
    console.log('🚀 DRAG START EVENT TRIGGERED');
    console.log('🚀 Target element:', e.target);
    console.log('🚀 Target classes:', e.target.classList.toString());
    console.log('🚀 Target dataset:', e.target.dataset);
    
    try {
        // Prevent multiple calls
        if (e.target.classList.contains('dragging')) {
            console.log('🚀 Already handling drag for this element');
            return;
        }
        
        if (e.target.classList.contains('event-item')) {
            console.log('🚀 Event item detected!');
            const eventIndex = e.target.dataset.eventIndex;
            
            console.log('🚀 Starting drag with event index:', eventIndex);
            console.log('🚀 Available events:', window.parsedEvents);
            console.log('🚀 Events count:', window.parsedEvents ? window.parsedEvents.length : 'undefined');
            
            // Validate that we have a valid event index
            if (!eventIndex || eventIndex === '' || !window.parsedEvents) {
                console.error('❌ No event index or parsed events found');
                console.error('❌ Event index:', eventIndex);
                console.error('❌ Parsed events:', window.parsedEvents);
                e.preventDefault();
                return;
            }
            
            const eventData = window.parsedEvents[parseInt(eventIndex)];
            
            if (!eventData) {
                console.error('❌ No event data found for index:', eventIndex);
                e.preventDefault();
                return;
            }
            
            console.log('✅ Event data found:', eventData);
            
            // Set the data transfer with the event index
            console.log('🚀 Setting data transfer...');
            e.dataTransfer.setData('text/plain', eventIndex);
            e.dataTransfer.setData('text/event-type', 'ics-event');
            
            console.log('✅ Data transfer set with index:', eventIndex);
            console.log('✅ Data transfer types:', e.dataTransfer.types);
            console.log('✅ Data transfer effect allowed:', e.dataTransfer.effectAllowed);
            
            // Add visual feedback
            e.target.classList.add('dragging');
            e.target.style.opacity = '0.6';
            e.target.style.transform = 'rotate(2deg) scale(1.05)';
            
            console.log('✅ Drag started successfully with index:', eventIndex);
        } else {
            console.log('🚀 Drag start on non-event-item element');
        }
    } catch (error) {
        console.error('❌ Error in handleDragStart:', error);
        console.error('❌ Error stack:', error.stack);
    }
}

// Drag over handler
function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

// Drag enter handler
function handleDragEnter(e) {
    e.preventDefault();
    
    // Add drag-over class to calendar days
    if (e.target.classList.contains('calendar-day')) {
        e.target.classList.add('drag-over');
    }
    
    // Add drag-over class to time slots
    if (e.target.classList.contains('time-slot') || e.target.classList.contains('hour-slot')) {
        e.target.classList.add('drag-over');
        // Also highlight the parent calendar day
        const calendarDay = e.target.closest('.calendar-day');
        if (calendarDay) {
            calendarDay.classList.add('drag-over');
        }
    }
}

// Drag leave handler
function handleDragLeave(e) {
    // Only remove drag-over if we're actually leaving the element
    if (!e.target.contains(e.relatedTarget)) {
        e.target.classList.remove('drag-over');
    }
}

// Drop handler
function handleDrop(e) {
    e.preventDefault();
    e.target.classList.remove('drag-over');
    
    if (!isAuthenticated) {
        alert('Please sign in to Google Calendar first');
        return;
    }
    
    try {
        const eventData = JSON.parse(e.dataTransfer.getData('text/plain'));
        addEventToGoogleCalendar(eventData);
        
        // Remove the dragged element
        const draggedElement = document.querySelector('.dragging');
        if (draggedElement) {
            draggedElement.remove();
        }
    } catch (error) {
        console.error('Error handling drop:', error);
        alert('Error adding event to calendar');
    }
}

// Calculate time from time slot (15-minute increments)
function calculateTimeFromTimeSlot(timeSlot) {
    const hour = parseInt(timeSlot.dataset.hour);
    const quarter = parseInt(timeSlot.dataset.quarter);
    const minutes = quarter * 15;
    
    const date = new Date();
    date.setHours(hour, minutes, 0, 0);
    return date;
}

// Calculate time from hour slot
function calculateTimeFromHourSlot(hourSlot) {
    const hour = parseInt(hourSlot.dataset.hour);
    
    const date = new Date();
    date.setHours(hour, 0, 0, 0);
    return date;
}

// Create Google Calendar event from ICS event
async function createGoogleCalendarEventFromICS(icsEvent, targetDay, targetTime) {
    try {
        if (!isAuthenticated) {
            showNotification('Please sign in to Google Calendar first', 'error');
            return;
        }
        
        const targetDate = targetDay.dataset.date;
        const [year, month, day] = targetDate.split('-').map(Number);
        
        let startTime, endTime;
        
        if (targetTime) {
            // Use the specific time slot
            startTime = new Date(year, month - 1, day, targetTime.getHours(), targetTime.getMinutes(), 0, 0);
            endTime = new Date(startTime.getTime() + 60 * 60 * 1000); // Default 1 hour duration
        } else {
            // Use the original event time if available, otherwise default to 9 AM
            const originalStart = new Date(icsEvent.start);
            startTime = new Date(year, month - 1, day, originalStart.getHours() || 9, originalStart.getMinutes() || 0, 0, 0);
            endTime = new Date(startTime.getTime() + 60 * 60 * 1000); // Default 1 hour duration
        }
        
        const event = {
            summary: icsEvent.summary || 'Untitled Event',
            description: icsEvent.description || '',
            location: icsEvent.location || '',
            start: startTime.toISOString(),
            end: endTime.toISOString()
        };
        
        const response = await fetch('/add_event', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(event)
        });
        
        const data = await response.json();
        
                if (response.ok) {
                    showNotification(`Event "${event.summary}" added to Google Calendar!`, 'success');
                    
                    // Remove the dragged element from the left panel
                    const draggedElement = document.querySelector('.dragging');
                    if (draggedElement) {
                        const eventIndex = parseInt(draggedElement.dataset.eventIndex);
                        
                        // Remove from stored events
                        if (window.parsedEvents && window.parsedEvents[eventIndex]) {
                            window.parsedEvents.splice(eventIndex, 1);
                            console.log('Removed event from stored events, new count:', window.parsedEvents.length);
                        }
                        
                        // Animate removal
                        draggedElement.style.opacity = '0';
                        draggedElement.style.transform = 'scale(0.8)';
                        setTimeout(() => {
                            draggedElement.remove();
                            
                            // Update event indices for remaining items
                            const remainingItems = document.querySelectorAll('.event-item');
                            remainingItems.forEach((item, newIndex) => {
                                item.dataset.eventIndex = newIndex;
                            });
                        }, 300);
                    }
                    
                    // Refresh the calendar view
                    setTimeout(() => {
                        loadCalendarEvents();
                    }, 1000);
                } else {
                    throw new Error(data.error || 'Error adding event to calendar');
                }
        
    } catch (error) {
        console.error('Error creating calendar event from ICS:', error);
        showNotification('Error adding event to Google Calendar: ' + error.message, 'error');
    }
}

// Add event to Google Calendar (legacy function for direct API calls)
async function addEventToGoogleCalendar(eventData) {
    try {
        const event = {
            summary: eventData.summary || 'Untitled Event',
            description: eventData.description || '',
            location: eventData.location || '',
            start: eventData.start,
            end: eventData.end
        };
        
        const response = await fetch('/add_event', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(event)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Event added to Google Calendar successfully!', 'success');
            // Remove the dragged element from the left panel
            const draggedElement = document.querySelector('.dragging');
            if (draggedElement) {
                draggedElement.remove();
            }
            // Refresh the calendar view
            setTimeout(() => {
                loadCalendarEvents();
            }, 1000);
        } else {
            throw new Error(data.error || 'Error adding event to calendar');
        }
        
    } catch (error) {
        console.error('Error creating calendar event:', error);
        showNotification('Error adding event to Google Calendar: ' + error.message, 'error');
    }
}

// Load Google Calendar events
async function loadCalendarEvents() {
    if (!isAuthenticated) return;
    
    try {
        console.log('Loading calendar events...');
        const response = await fetch('/get_events');
        const data = await response.json();
        
        if (response.ok) {
            console.log(`Loaded ${data.events.length} events`);
            displayCalendarEvents(data.events);
        } else {
            throw new Error(data.error || 'Error loading calendar events');
        }
        
    } catch (error) {
        console.error('Error loading calendar events:', error);
        document.getElementById('calendar-view').innerHTML = '<div class="empty-state">Error loading calendar events</div>';
    }
}

// Global variables for calendar navigation
let currentDateOffset = 0;
let allEvents = [];
let currentView = 'three-days'; // Default view

// Display Google Calendar events in horizontal view
function displayCalendarEvents(events) {
    const container = document.getElementById('calendar-view');
    
    if (events.length === 0) {
        container.innerHTML = '<div class="empty-state">No upcoming events found in any of your calendars</div>';
        return;
    }
    
    // Store events globally for navigation
    allEvents = events;
    currentDateOffset = 0;
    
    // Group events by date
    const eventsByDate = groupEventsByDate(events);
    
    // Create calendar legend
    const calendarColors = getCalendarColors(events);
    const legendHTML = createCalendarLegend(calendarColors);
    
    // Create navigation
    const navigationHTML = createNavigationHTML();
    
    // Create days container
    const daysHTML = createDaysHTML(eventsByDate);
    
    container.innerHTML = legendHTML + navigationHTML + daysHTML;
    
    // Add event listeners for navigation
    setupNavigationListeners();
    
    // Add drag and drop functionality
    setupDragAndDrop();
    
    // Add hover tooltips
    setupHoverTooltips();
    
    // Update the calendar view
    updateCalendarView();
}

// Create navigation HTML
function createNavigationHTML() {
    return `
        <div class="calendar-navigation">
            <button id="prev-day" class="nav-button">
                <span>←</span> Previous Day
            </button>
            <div id="current-date-display" class="current-date-display">
                <!-- Will be updated by JavaScript -->
            </div>
            <button id="next-day" class="nav-button">
                Next Day <span>→</span>
            </button>
        </div>
    `;
}

// Create days container HTML
function createDaysHTML(eventsByDate) {
    return `
        <div class="calendar-days-container" id="calendar-days-container">
            <!-- Days will be populated by JavaScript -->
        </div>
    `;
}

// Handle view change
function handleViewChange(e) {
    const view = e.target.closest('.view-option').dataset.view;
    if (view === currentView) return;
    
    // Update active state
    document.querySelectorAll('.view-option').forEach(btn => btn.classList.remove('active'));
    e.target.closest('.view-option').classList.add('active');
    
    // Update slider position
    updateSliderPosition(e.target.closest('.view-option'));
    
    // Change view
    currentView = view;
    currentDateOffset = 0; // Reset to current date
    
    // Update calendar
    updateCalendarView();
}

// Update slider position
function updateSliderPosition(activeButton) {
    const slider = document.querySelector('.view-selector-slider');
    const selector = document.querySelector('.view-selector');
    const buttons = document.querySelectorAll('.view-option');
    
    const buttonIndex = Array.from(buttons).indexOf(activeButton);
    const buttonWidth = activeButton.offsetWidth;
    const buttonLeft = activeButton.offsetLeft;
    
    slider.style.width = `${buttonWidth}px`;
    slider.style.transform = `translateX(${buttonLeft}px)`;
}

// Update the calendar view
function updateCalendarView() {
    const eventsByDate = groupEventsByDate(allEvents);
    const days = getDaysForCurrentView();
    const calendarColors = getCalendarColors(allEvents);
    
    // Update current date display
    const currentDateDisplay = document.getElementById('current-date-display');
    if (currentDateDisplay) {
        const today = new Date();
        const currentDate = new Date(today);
        currentDate.setDate(today.getDate() + currentDateOffset);
        currentDateDisplay.textContent = currentDate.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
    }
    
    // Update navigation buttons
    const prevButton = document.getElementById('prev-day');
    const nextButton = document.getElementById('next-day');
    if (prevButton) prevButton.disabled = currentDateOffset <= -14; // Limit to 14 days back
    if (nextButton) nextButton.disabled = currentDateOffset >= 60; // Limit to 60 days forward
    
    // Create days HTML
    const daysContainer = document.getElementById('calendar-days-container');
    if (daysContainer) {
        const daysHTML = days.map(day => {
            const dayEvents = eventsByDate[day.dateString] || [];
            return createDayView(day, dayEvents);
        }).join('');
        
        daysContainer.innerHTML = daysHTML;
    }
}

// Get days for current view
function getDaysForCurrentView() {
    const days = [];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + currentDateOffset);
    
    let dayCount = 3; // Default to 3 days
    
    switch (currentView) {
        case 'one-day':
            dayCount = 1;
            break;
        case 'three-days':
            dayCount = 3;
            break;
        case 'week':
            dayCount = 7;
            break;
    }
    
    console.log(`Getting ${dayCount} days for view: ${currentView}`);
    
    for (let i = 0; i < dayCount; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        
        const today = new Date();
        const isToday = date.toDateString() === today.toDateString();
        
        const dayInfo = {
            date: date,
            dateString: date.toISOString().split('T')[0],
            dayName: date.toLocaleDateString('en-US', { weekday: 'long' }),
            dayDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            isToday: isToday
        };
        
        console.log('Day', i, ':', dayInfo.dateString, dayInfo.dayName);
        days.push(dayInfo);
    }
    
    return days;
}

// Get days for current offset (legacy function)
function getDaysForOffset(offset) {
    const days = [];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + offset);
    
    console.log('Getting days for offset:', offset, 'starting from:', startDate.toISOString().split('T')[0]);
    
    // Show only 3 days at a time
    for (let i = 0; i < 3; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        
        const today = new Date();
        const isToday = date.toDateString() === today.toDateString();
        
        const dayInfo = {
            date: date,
            dateString: date.toISOString().split('T')[0],
            dayName: date.toLocaleDateString('en-US', { weekday: 'long' }),
            dayDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            isToday: isToday
        };
        
        console.log('Day', i, ':', dayInfo.dateString, dayInfo.dayName);
        days.push(dayInfo);
    }
    
    return days;
}

// Setup navigation event listeners
function setupNavigationListeners() {
    const prevButton = document.getElementById('prev-day');
    const nextButton = document.getElementById('next-day');
    
    if (prevButton) {
        prevButton.addEventListener('click', () => {
            if (currentDateOffset > -14) {
                currentDateOffset--;
                updateCalendarView();
            }
        });
    }
    
    if (nextButton) {
        nextButton.addEventListener('click', () => {
            if (currentDateOffset < 60) {
                currentDateOffset++;
                updateCalendarView();
            }
        });
    }
}

// Setup drag and drop functionality
function setupDragAndDrop() {
    // Add drag event listeners to all calendar events
    document.addEventListener('dragstart', handleDragStart);
    document.addEventListener('dragend', handleDragEnd);
    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('drop', handleDrop);
    document.addEventListener('dragenter', handleDragEnter);
    document.addEventListener('dragleave', handleDragLeave);
    
    // Initialize Sortable.js for smoother interactions
    initializeSortable();
    
    // Setup time selection functionality
    setupTimeSelection();
}

// Initialize Sortable.js for smooth drag and drop
function initializeSortable() {
    // Make each calendar day sortable
    document.querySelectorAll('.calendar-day').forEach(dayElement => {
        new Sortable(dayElement.querySelector('.events-container'), {
            group: 'calendar-events',
            animation: 200,
            ghostClass: 'sortable-ghost',
            chosenClass: 'sortable-chosen',
            dragClass: 'sortable-drag',
            forceFallback: true,
            fallbackClass: 'sortable-fallback',
            onStart: function(evt) {
                evt.item.classList.add('dragging');
            },
            onEnd: function(evt) {
                evt.item.classList.remove('dragging');
                handleSortableDrop(evt);
            }
        });
    });
    
    // Make hour slots sortable
    document.querySelectorAll('.hour-slot').forEach(slotElement => {
        new Sortable(slotElement, {
            group: 'calendar-events',
            animation: 150,
            ghostClass: 'sortable-ghost',
            chosenClass: 'sortable-chosen',
            onEnd: function(evt) {
                handleSortableDrop(evt);
            }
        });
    });
}

// Setup hover tooltips
function setupHoverTooltips() {
    document.addEventListener('mouseover', function(e) {
        const eventElement = e.target.closest('.calendar-event');
        if (eventElement) {
            const tooltip = eventElement.querySelector('.event-description-tooltip');
            if (tooltip && tooltip.textContent.trim() !== 'No description') {
                tooltip.style.display = 'block';
            }
        }
    });
    
    document.addEventListener('mouseout', function(e) {
        const eventElement = e.target.closest('.calendar-event');
        if (eventElement) {
            const tooltip = eventElement.querySelector('.event-description-tooltip');
            if (tooltip) {
                tooltip.style.display = 'none';
            }
        }
    });
}

// Drag start handler
function handleDragStart(e) {
    if (e.target.classList.contains('calendar-event') || e.target.classList.contains('event-block')) {
        e.dataTransfer.setData('text/plain', e.target.dataset.event);
        e.target.classList.add('dragging');
    }
}

// Drag end handler
function handleDragEnd(e) {
    // Clean up dragging state
    e.target.classList.remove('dragging');
    e.target.style.opacity = '';
    e.target.style.transform = '';
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
}

// Handle Sortable.js drop events
function handleSortableDrop(evt) {
    const eventElement = evt.item;
    const eventData = JSON.parse(eventElement.dataset.event);
    const targetDay = evt.to.closest('.calendar-day');
    const targetHourSlot = evt.to.closest('.hour-slot');
    
    if (targetDay) {
        if (targetHourSlot) {
            // Moved to specific time slot
            moveGoogleCalendarEventToTime(eventData, targetDay, targetHourSlot);
        } else {
            // Moved to different day
            moveGoogleCalendarEvent(eventData, targetDay);
        }
    }
}

// Setup time selection functionality
function setupTimeSelection() {
    // Add event listeners to all hour slots for time selection
    document.addEventListener('mousedown', handleTimeSelectionStart);
    document.addEventListener('mousemove', handleTimeSelectionMove);
    document.addEventListener('mouseup', handleTimeSelectionEnd);
    document.addEventListener('mouseleave', handleTimeSelectionCancel);
}

// Handle time selection start
function handleTimeSelectionStart(e) {
    // Only handle clicks on time slots, not on events
    if (!e.target.classList.contains('time-slot') || e.target.closest('.event-block')) {
        return;
    }
    
    // Don't start selection if clicking on an event
    if (e.target.closest('.event-block')) {
        return;
    }
    
    if (!isAuthenticated) {
        showNotification('Please sign in to Google Calendar first', 'error');
        return;
    }
    
    isSelecting = true;
    const timeSlot = e.target.closest('.time-slot');
    const dayElement = timeSlot.closest('.calendar-day');
    
    if (!timeSlot || !dayElement) return;
    
    selectionStart = {
        hour: parseInt(timeSlot.dataset.hour),
        quarter: parseInt(timeSlot.dataset.quarter),
        day: dayElement.dataset.date,
        element: timeSlot
    };
    
    selectionEnd = { ...selectionStart };
    
    // Add visual feedback
    timeSlot.classList.add('selection-start');
    updateTimeSelection();
    
    e.preventDefault();
}

// Handle time selection move
function handleTimeSelectionMove(e) {
    if (!isSelecting) return;
    
    const timeSlot = e.target.closest('.time-slot');
    const dayElement = timeSlot ? timeSlot.closest('.calendar-day') : null;
    
    if (!timeSlot || !dayElement || dayElement.dataset.date !== selectionStart.day) {
        return;
    }
    
    const newHour = parseInt(timeSlot.dataset.hour);
    const newQuarter = parseInt(timeSlot.dataset.quarter);
    
    // Update selection end
    selectionEnd = {
        hour: newHour,
        quarter: newQuarter,
        day: dayElement.dataset.date,
        element: timeSlot
    };
    
    updateTimeSelection();
}

// Handle time selection end
function handleTimeSelectionEnd(e) {
    if (!isSelecting) return;
    
    isSelecting = false;
    
    // Calculate start and end times in 15-minute increments
    const startTime = calculateTimeFromSelection(selectionStart);
    const endTime = calculateTimeFromSelection(selectionEnd);
    
    // Ensure start is before end
    const actualStart = startTime < endTime ? startTime : endTime;
    const actualEnd = startTime < endTime ? endTime : startTime;
    
    // Only create event if there's a meaningful selection (at least 15 minutes)
    const duration = actualEnd - actualStart;
    if (duration >= 15) {
        createEventFromSelection(actualStart, actualEnd, selectionStart.day);
    }
    
    clearTimeSelection();
}

// Calculate time from selection (in minutes from midnight)
function calculateTimeFromSelection(selection) {
    return selection.hour * 60 + selection.quarter * 15;
}

// Handle time selection cancel
function handleTimeSelectionCancel() {
    if (isSelecting) {
        isSelecting = false;
        clearTimeSelection();
    }
}

// Update time selection visual feedback
function updateTimeSelection() {
    if (!isSelecting || !selectionStart || !selectionEnd) return;
    
    const startTime = calculateTimeFromSelection(selectionStart);
    const endTime = calculateTimeFromSelection(selectionEnd);
    const actualStart = Math.min(startTime, endTime);
    const actualEnd = Math.max(startTime, endTime);
    
    const dayElement = selectionStart.element.closest('.calendar-day');
    
    // Clear previous selection
    clearTimeSelectionVisuals();
    
    // Highlight time slots in selection
    for (let minutes = actualStart; minutes <= actualEnd; minutes += 15) {
        const hour = Math.floor(minutes / 60);
        const quarter = Math.floor((minutes % 60) / 15);
        
        const timeSlot = dayElement.querySelector(`[data-hour="${hour}"][data-quarter="${quarter}"]`);
        if (timeSlot) {
            if (minutes === actualStart) {
                timeSlot.classList.add('selection-start');
            } else if (minutes === actualEnd) {
                timeSlot.classList.add('selection-end');
            } else {
                timeSlot.classList.add('selecting');
            }
        }
    }
    
    // Create or update selection overlay
    createSelectionOverlay(actualStart, actualEnd, dayElement);
    
    // Update tooltip
    updateSelectionTooltip(actualStart, actualEnd);
}

// Create selection overlay
function createSelectionOverlay(startMinutes, endMinutes, dayElement) {
    if (currentSelection) {
        currentSelection.remove();
    }
    
    const startPosition = ((startMinutes / 60) - 6) * 30; // Convert to pixels
    const height = ((endMinutes - startMinutes) / 60) * 30; // Convert to pixels
    
    currentSelection = document.createElement('div');
    currentSelection.className = 'time-selection active';
    currentSelection.style.cssText = `
        top: ${startPosition}px;
        height: ${height}px;
        left: 50px;
        right: 0;
    `;
    
    dayElement.querySelector('.events-container').appendChild(currentSelection);
}

// Update selection tooltip
function updateSelectionTooltip(startMinutes, endMinutes) {
    if (selectionTooltip) {
        selectionTooltip.remove();
    }
    
    const startHour = Math.floor(startMinutes / 60);
    const startMinute = startMinutes % 60;
    const endHour = Math.floor(endMinutes / 60);
    const endMinute = endMinutes % 60;
    
    const startTime = formatTime(startHour, startMinute);
    const endTime = formatTime(endHour, endMinute);
    const duration = Math.round((endMinutes - startMinutes) / 15) * 15; // Round to nearest 15 minutes
    
    selectionTooltip = document.createElement('div');
    selectionTooltip.className = 'selection-tooltip';
    selectionTooltip.textContent = `${startTime} - ${endTime} (${Math.floor(duration / 60)}h ${duration % 60}m)`;
    
    if (currentSelection) {
        currentSelection.appendChild(selectionTooltip);
    }
}

// Format time with minutes
function formatTime(hour, minute) {
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    const displayMinute = minute.toString().padStart(2, '0');
    return `${displayHour}:${displayMinute} ${period}`;
}

// Create event from time selection
function createEventFromSelection(startMinutes, endMinutes, date) {
    const startHour = Math.floor(startMinutes / 60);
    const startMinute = startMinutes % 60;
    const endHour = Math.floor(endMinutes / 60);
    const endMinute = endMinutes % 60;
    
    const startDateTime = new Date(date);
    startDateTime.setHours(startHour, startMinute, 0, 0);
    
    const endDateTime = new Date(date);
    endDateTime.setHours(endHour, endMinute, 0, 0);
    
    // Open modal with pre-filled times
    currentEditingEvent = null;
    document.getElementById('modal-title').textContent = 'Add New Event';
    document.getElementById('delete-event').style.display = 'none';
    
    // Pre-fill form with selected time range
    document.getElementById('event-title').value = '';
    document.getElementById('event-description').value = '';
    document.getElementById('event-location').value = '';
    document.getElementById('event-start-date').value = date;
    document.getElementById('event-start-time').value = startDateTime.toTimeString().split(' ')[0].substring(0, 5);
    document.getElementById('event-end-date').value = date;
    document.getElementById('event-end-time').value = endDateTime.toTimeString().split(' ')[0].substring(0, 5);
    
    showEventModal();
}

// Clear time selection
function clearTimeSelection() {
    isSelecting = false;
    selectionStart = null;
    selectionEnd = null;
    clearTimeSelectionVisuals();
}

// Clear time selection visuals
function clearTimeSelectionVisuals() {
    // Remove selection classes from time slots
    document.querySelectorAll('.time-slot.selecting, .time-slot.selection-start, .time-slot.selection-end').forEach(slot => {
        slot.classList.remove('selecting', 'selection-start', 'selection-end');
    });
    
    // Remove selection overlay
    if (currentSelection) {
        currentSelection.remove();
        currentSelection = null;
    }
    
    // Remove tooltip
    if (selectionTooltip) {
        selectionTooltip.remove();
        selectionTooltip = null;
    }
}

// Initialize view selector
function initializeViewSelector() {
    // Set initial slider position
    const activeButton = document.querySelector('.view-option.active');
    if (activeButton) {
        updateSliderPosition(activeButton);
    }
}

// Drag over handler
function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

// Drag enter handler
function handleDragEnter(e) {
    e.preventDefault();
    if (e.target.classList.contains('calendar-day') || e.target.closest('.calendar-day')) {
        e.target.closest('.calendar-day').classList.add('drag-over');
    } else if (e.target.classList.contains('hour-slot')) {
        e.target.classList.add('drag-over');
    }
}

// Drag leave handler
function handleDragLeave(e) {
    if (e.target.classList.contains('calendar-day') || e.target.closest('.calendar-day')) {
        e.target.closest('.calendar-day').classList.remove('drag-over');
    } else if (e.target.classList.contains('hour-slot')) {
        e.target.classList.remove('drag-over');
    }
}

// Drop handler
function handleDrop(e) {
    console.log('🎯 DROP EVENT TRIGGERED');
    console.log('🎯 Drop target:', e.target);
    console.log('🎯 Drop target classes:', e.target.classList.toString());
    
    e.preventDefault();
    const calendarDay = e.target.closest('.calendar-day');
    const hourSlot = e.target.closest('.hour-slot');
    const timeSlot = e.target.closest('.time-slot');
    
    console.log('🎯 Calendar day found:', calendarDay);
    console.log('🎯 Hour slot found:', hourSlot);
    console.log('🎯 Time slot found:', timeSlot);
    
    // Remove drag-over classes
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    
    if (calendarDay) {
        console.log('🎯 Processing drop on calendar day');
        try {
            // Get the event index from drag data
            const eventIndex = e.dataTransfer.getData('text/plain');
            const eventType = e.dataTransfer.getData('text/event-type');
            
            console.log('🎯 Event index from drag:', eventIndex);
            console.log('🎯 Event type:', eventType);
            console.log('🎯 Available data types:', e.dataTransfer.types);
            console.log('🎯 Data transfer effect allowed:', e.dataTransfer.effectAllowed);
            console.log('🎯 Data transfer drop effect:', e.dataTransfer.dropEffect);
            
            // Try to get all possible data
            console.log('🎯 All data transfer data:');
            e.dataTransfer.types.forEach(type => {
                console.log(`🎯 Type "${type}":`, e.dataTransfer.getData(type));
            });
            
            // Check if we have valid data
            if (!eventIndex || eventIndex.trim() === '') {
                throw new Error('No event index found in drag operation');
            }
            
            // Get event data from stored events
            let eventData;
            if (eventType === 'ics-event' && window.parsedEvents) {
                const index = parseInt(eventIndex);
                eventData = window.parsedEvents[index];
                
                if (!eventData) {
                    throw new Error(`No event data found for index ${index}`);
                }
                
                console.log('✅ Retrieved event data:', eventData);
            } else {
                throw new Error('Invalid event type or no parsed events available');
            }
            
            // If it's from ICS (left side), add to Google Calendar
            if (eventType === 'ics-event' || (eventData.calendar_name && 
                (eventData.calendar_name.includes('Canvas') || eventData.calendar_name.includes('ICS')))) {
                
                // Calculate target time
                let targetTime = null;
                if (timeSlot) {
                    targetTime = calculateTimeFromTimeSlot(timeSlot);
                } else if (hourSlot) {
                    targetTime = calculateTimeFromHourSlot(hourSlot);
                }
                
                // Create Google Calendar event from ICS event
                createGoogleCalendarEventFromICS(eventData, calendarDay, targetTime);
            } else {
                // If it's a Google Calendar event, move it to the new date/time
                if (hourSlot) {
                    moveGoogleCalendarEventToTime(eventData, calendarDay, hourSlot);
                } else {
                    moveGoogleCalendarEvent(eventData, calendarDay);
                }
            }
            
        } catch (error) {
            console.error('Error handling drop:', error);
            console.error('Error details:', {
                message: error.message,
                stack: error.stack,
                rawData: e.dataTransfer.getData('text/plain')
            });
            showNotification('Error processing drop: ' + error.message, 'error');
        }
    }
}

// Move Google Calendar event to new date
async function moveGoogleCalendarEvent(eventData, targetDay) {
    try {
        const targetDate = targetDay.dataset.date;
        console.log('Moving event to date:', targetDate);
        
        // Calculate new start and end times for the target date
        const originalStart = new Date(eventData.start);
        const originalEnd = new Date(eventData.end);
        const duration = originalEnd.getTime() - originalStart.getTime();
        
        // Set new start time to same time on target date
        const [year, month, day] = targetDate.split('-').map(Number);
        const newStartTime = new Date(year, month - 1, day, originalStart.getHours(), originalStart.getMinutes(), 0, 0);
        const newEndTime = new Date(newStartTime.getTime() + duration);
        
        console.log('Original start:', originalStart.toISOString());
        console.log('Original end:', originalEnd.toISOString());
        console.log('New start time:', newStartTime.toISOString());
        console.log('New end time:', newEndTime.toISOString());
        
        // Update the event in Google Calendar
        const response = await fetch('/update_event', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                id: eventData.id,
                calendar_id: eventData.calendar_id || 'primary',
                summary: eventData.summary,
                description: eventData.description,
                location: eventData.location,
                start: newStartTime.toISOString(),
                end: newEndTime.toISOString()
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification(`Event moved to ${targetDate}`, 'success');
            // Refresh the calendar view to show the updated event
            setTimeout(() => {
                loadCalendarEvents();
            }, 1000);
        } else {
            throw new Error(data.error || 'Error updating event');
        }
        
    } catch (error) {
        console.error('Error moving event:', error);
        showNotification('Error moving event: ' + error.message, 'error');
    }
}

// Move Google Calendar event to specific time slot
async function moveGoogleCalendarEventToTime(eventData, targetDay, hourSlot) {
    try {
        console.log('Moving event to time slot:', eventData.summary);
        const targetDate = targetDay.dataset.date;
        const targetHour = parseInt(hourSlot.dataset.hour);
        
        console.log('Target date:', targetDate);
        console.log('Target hour:', targetHour);
        
        // Create a proper date object for the target date in local timezone
        const [year, month, day] = targetDate.split('-').map(Number);
        const newStartTime = new Date(year, month - 1, day, targetHour, 0, 0, 0);
        
        const originalStart = new Date(eventData.start);
        const originalEnd = new Date(eventData.end);
        const duration = originalEnd.getTime() - originalStart.getTime();
        
        const newEndTime = new Date(newStartTime.getTime() + duration);
        
        console.log('Original start:', originalStart.toISOString());
        console.log('Original end:', originalEnd.toISOString());
        console.log('New start time:', newStartTime.toISOString());
        console.log('New end time:', newEndTime.toISOString());
        console.log('New start time local:', newStartTime.toString());
        console.log('New end time local:', newEndTime.toString());
        
        // Update the event in Google Calendar
        const response = await fetch('/update_event', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                id: eventData.id,
                calendar_id: eventData.calendar_id || 'primary',
                summary: eventData.summary,
                description: eventData.description,
                location: eventData.location,
                start: newStartTime.toISOString(),
                end: newEndTime.toISOString()
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            console.log('Event updated successfully');
            showNotification(`Event moved to ${formatHour(targetHour)} on ${targetDate}`, 'success');
            // Refresh the calendar view to show the updated event
            setTimeout(() => {
                loadCalendarEvents();
            }, 1000);
        } else {
            console.error('Error updating event:', data);
            throw new Error(data.error || 'Error updating event');
        }
        
    } catch (error) {
        console.error('Error moving event to time:', error);
        showNotification('Error moving event to new time: ' + error.message, 'error');
    }
}

// Group events by date
function groupEventsByDate(events) {
    const grouped = {};
    
    events.forEach(event => {
        if (event.start) {
            const eventDate = new Date(event.start);
            const dateString = eventDate.toISOString().split('T')[0];
            
            if (!grouped[dateString]) {
                grouped[dateString] = [];
            }
            grouped[dateString].push(event);
        }
    });
    
    return grouped;
}

// Get next 3 days
function getNext3Days() {
    const days = [];
    const today = new Date();
    
    for (let i = 0; i < 3; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        
        days.push({
            date: date,
            dateString: date.toISOString().split('T')[0],
            dayName: date.toLocaleDateString('en-US', { weekday: 'long' }),
            dayDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            isToday: i === 0
        });
    }
    
    return days;
}

// Get calendar colors mapping
function getCalendarColors(events) {
    const colors = {};
    const colorPalette = ['primary', 'work', 'personal', 'school', 'other'];
    let colorIndex = 0;
    
    events.forEach(event => {
        if (event.calendar_name && !colors[event.calendar_name]) {
            colors[event.calendar_name] = colorPalette[colorIndex % colorPalette.length];
            colorIndex++;
        }
    });
    
    return colors;
}

// Create calendar legend
function createCalendarLegend(calendarColors) {
    const legendItems = Object.entries(calendarColors).map(([name, color]) => `
        <div class="legend-item">
            <div class="legend-color ${color}"></div>
            <span>${name}</span>
        </div>
    `).join('');
    
    return `<div class="calendar-legend">${legendItems}</div>`;
}

// Create day view with hourly grid
function createDayView(day, events) {
    const dayClass = day.isToday ? 'today' : '';
    const hourlyGrid = createHourlyGrid(day, events);
    
    console.log('Creating day view for:', day.dateString, 'with', events.length, 'events');
    
    return `
        <div class="calendar-day ${dayClass}" data-date="${day.dateString}">
            <div class="calendar-day-header">
                <div class="day-name">${day.dayName}</div>
                <div class="day-date">${day.dayDate}</div>
            </div>
            <div class="day-events">
                ${hourlyGrid}
            </div>
        </div>
    `;
}

// Create hourly grid for a day with 15-minute slots
function createHourlyGrid(day, events) {
    const timeSlots = [];
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Create 15-minute time slots from 6 AM to 11 PM
    for (let hour = 6; hour <= 23; hour++) {
        for (let quarter = 0; quarter < 4; quarter++) {
            const minute = quarter * 15;
            const timeSlot = hour * 4 + quarter; // Unique identifier for each 15-min slot
            const isCurrentTime = day.isToday && hour === currentHour && 
                                 Math.floor(currentMinute / 15) === quarter;
            
            let timeLabel = '';
            let slotClass = 'time-slot';
            
            // Add time labels for hour marks and half-hour marks
            if (quarter === 0) {
                timeLabel = formatHour(hour);
                slotClass += ' hour-mark';
            } else if (quarter === 2) {
                timeLabel = formatHour(hour) + ':30';
                slotClass += ' half-hour-mark';
            }
            
            if (isCurrentTime) {
                slotClass += ' current-time';
            }
            
            timeSlots.push(`
                <div class="${slotClass}" data-hour="${hour}" data-quarter="${quarter}" data-time-slot="${timeSlot}">
                    ${timeLabel ? `<div class="time-label">${timeLabel}</div>` : ''}
                </div>
            `);
        }
    }
    
    // Create events positioned in time slots
    const eventBlocks = events.map(event => createEventBlock(event, day.date)).join('');
    
    return `
        <div class="hourly-grid">
            ${timeSlots.join('')}
            <div class="events-container">
                ${eventBlocks}
            </div>
        </div>
    `;
}

// Format hour for display
function formatHour(hour) {
    if (hour === 0) return '12 AM';
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return '12 PM';
    return `${hour - 12} PM`;
}

// Create event block positioned in time slot
function createEventBlock(event, dayDate) {
    if (!event.start) return '';
    
    const startTime = new Date(event.start);
    const endTime = new Date(event.end);
    const startHour = startTime.getHours();
    const startMinute = startTime.getMinutes();
    const endHour = endTime.getHours();
    const endMinute = endTime.getMinutes();
    
    // Calculate position and height using 15-minute slots (7.5px each)
    const startQuarter = Math.floor(startMinute / 15);
    const endQuarter = Math.floor(endMinute / 15);
    
    const topPosition = ((startHour - 6) * 4 + startQuarter) * 7.5;
    const duration = ((endHour - startHour) * 4 + (endQuarter - startQuarter)) * 7.5;
    const height = Math.max(duration, 15); // Minimum height of 15px
    
    const calendarColors = getCalendarColors([event]);
    const calendarColor = calendarColors[event.calendar_name] || 'other';
    
    return `
        <div class="event-block ${calendarColor}" 
             data-event='${JSON.stringify(event)}'
             draggable="true"
             style="top: ${topPosition}px; height: ${height}px;"
             title="${event.description || ''}"
             onclick="openEditEventModal(${JSON.stringify(event).replace(/"/g, '&quot;')})">
            <div class="event-block-title">${event.summary || 'Untitled Event'}</div>
            <div class="event-block-time">${formatEventTimeRange(event.start, event.end)}</div>
            ${event.location ? `<div class="event-block-location">📍 ${event.location}</div>` : ''}
        </div>
    `;
}

// Create event HTML (legacy for non-hourly view)
function createEventHTML(event) {
    const calendarColors = getCalendarColors([event]);
    const calendarColor = calendarColors[event.calendar_name] || 'other';
    const timeRange = formatEventTimeRange(event.start, event.end);
    
    return `
        <div class="calendar-event ${calendarColor}" 
             data-event='${JSON.stringify(event)}'
             draggable="true"
             title="${event.description || ''}">
            <div class="event-time">${timeRange}</div>
            <div class="event-title">${event.summary || 'Untitled Event'}</div>
            <div class="event-details">
                ${event.location ? `<div>📍 ${event.location}</div>` : ''}
            </div>
            <div class="event-calendar">${event.calendar_name || 'Unknown Calendar'}</div>
            <div class="event-description-tooltip" style="display: none;">
                ${event.description || 'No description'}
            </div>
        </div>
    `;
}

// Format event time range
function formatEventTimeRange(start, end) {
    if (!start) return 'All day';
    
    try {
        const startTime = new Date(start);
        const endTime = new Date(end);
        
        const startStr = startTime.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        });
        const endStr = endTime.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        });
        
        return `${startStr} - ${endStr}`;
    } catch (error) {
        return 'All day';
    }
}

// Global variable to track current event being edited
let currentEditingEvent = null;

// Time selection variables
let isSelecting = false;
let selectionStart = null;
let selectionEnd = null;
let currentSelection = null;
let selectionTooltip = null;

// Open modal for adding new event
function openAddEventModal() {
    if (!isAuthenticated) {
        showNotification('Please sign in to Google Calendar first', 'error');
        return;
    }
    
    currentEditingEvent = null;
    document.getElementById('modal-title').textContent = 'Add New Event';
    document.getElementById('delete-event').style.display = 'none';
    
    // Set default values
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const time = now.toTimeString().split(' ')[0].substring(0, 5);
    
    document.getElementById('event-title').value = '';
    document.getElementById('event-description').value = '';
    document.getElementById('event-location').value = '';
    document.getElementById('event-start-date').value = today;
    document.getElementById('event-start-time').value = time;
    document.getElementById('event-end-date').value = today;
    document.getElementById('event-end-time').value = time;
    
    showEventModal();
}

// Open modal for editing existing event
function openEditEventModal(eventData) {
    if (!isAuthenticated) {
        showNotification('Please sign in to Google Calendar first', 'error');
        return;
    }
    
    currentEditingEvent = eventData;
    document.getElementById('modal-title').textContent = 'Edit Event';
    document.getElementById('delete-event').style.display = 'block';
    
    // Populate form with event data
    const startDate = new Date(eventData.start);
    const endDate = new Date(eventData.end);
    
    document.getElementById('event-title').value = eventData.summary || '';
    document.getElementById('event-description').value = eventData.description || '';
    document.getElementById('event-location').value = eventData.location || '';
    document.getElementById('event-start-date').value = startDate.toISOString().split('T')[0];
    document.getElementById('event-start-time').value = startDate.toTimeString().split(' ')[0].substring(0, 5);
    document.getElementById('event-end-date').value = endDate.toISOString().split('T')[0];
    document.getElementById('event-end-time').value = endDate.toTimeString().split(' ')[0].substring(0, 5);
    
    showEventModal();
}

// Show the event modal
function showEventModal() {
    const modal = document.getElementById('event-modal');
    modal.classList.add('show');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

// Close the event modal
function closeEventModal() {
    const modal = document.getElementById('event-modal');
    modal.classList.remove('show');
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
    currentEditingEvent = null;
}

// Handle event form submission
async function handleEventSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const eventData = {
        title: formData.get('title'),
        description: formData.get('description'),
        location: formData.get('location'),
        startDate: formData.get('startDate'),
        startTime: formData.get('startTime'),
        endDate: formData.get('endDate'),
        endTime: formData.get('endTime')
    };
    
    // Validate required fields
    if (!eventData.title || !eventData.startDate || !eventData.startTime || !eventData.endDate || !eventData.endTime) {
        showNotification('Please fill in all required fields', 'error');
        return;
    }
    
    // Create ISO datetime strings
    const startDateTime = new Date(`${eventData.startDate}T${eventData.startTime}`);
    const endDateTime = new Date(`${eventData.endDate}T${eventData.endTime}`);
    
    if (startDateTime >= endDateTime) {
        showNotification('End time must be after start time', 'error');
        return;
    }
    
    const eventPayload = {
        summary: eventData.title,
        description: eventData.description,
        location: eventData.location,
        start: startDateTime.toISOString(),
        end: endDateTime.toISOString()
    };
    
    try {
        if (currentEditingEvent) {
            // Update existing event
            eventPayload.id = currentEditingEvent.id;
            eventPayload.calendar_id = currentEditingEvent.calendar_id || 'primary';
            
            const response = await fetch('/update_event', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(eventPayload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                showNotification('Event updated successfully!', 'success');
                closeEventModal();
                loadCalendarEvents();
            } else {
                throw new Error(data.error || 'Error updating event');
            }
        } else {
            // Create new event
            const response = await fetch('/add_event', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(eventPayload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                showNotification('Event created successfully!', 'success');
                closeEventModal();
                loadCalendarEvents();
            } else {
                throw new Error(data.error || 'Error creating event');
            }
        }
    } catch (error) {
        console.error('Error saving event:', error);
        showNotification('Error saving event: ' + error.message, 'error');
    }
}

// Delete current event
async function deleteCurrentEvent() {
    if (!currentEditingEvent) return;
    
    if (!confirm('Are you sure you want to delete this event?')) {
        return;
    }
    
    try {
        const response = await fetch('/delete_event', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: currentEditingEvent.id,
                calendar_id: currentEditingEvent.calendar_id || 'primary'
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Event deleted successfully!', 'success');
            closeEventModal();
            loadCalendarEvents();
        } else {
            throw new Error(data.error || 'Error deleting event');
        }
    } catch (error) {
        console.error('Error deleting event:', error);
        showNotification('Error deleting event: ' + error.message, 'error');
    }
}

// Show notification
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 18px;">${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span>
            <span>${message}</span>
        </div>
    `;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#007bff'};
        color: white;
        padding: 16px 24px;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.15);
        z-index: 1000;
        font-weight: 500;
        max-width: 400px;
        animation: slideIn 0.3s ease;
        border-left: 4px solid ${type === 'success' ? '#20c997' : type === 'error' ? '#fd7e14' : '#0d6efd'};
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 4000);
}

