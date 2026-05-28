# UX Specification — Uber-like Ride App

## Design Direction

### Theme
- **Dark theme** with role-based accent colors
- Background: `#1C1C1E` (primary), `#2C2C2E` (cards/surfaces), `#3A3A3C` (elevated)
- Passenger accent: `#007AFF` (blue)
- Driver accent: `#34C759` (green)
- Text: `#FFFFFF` (primary), `#ABABAB` (secondary), `#8E8E93` (tertiary)
- Error/Reject: `#FF3B30`
- Status colors: REQUESTED `#FF9500`, ACCEPTED `#007AFF`, IN_PROGRESS `#34C759`, COMPLETED `#8E8E93`

### Typography
- Display font: **Poppins** (headings, status labels)
- Body font: **Inter** (body text, details)
- Scale: Display 28px → Heading 20px → Subheading 17px → Body 15px → Caption 13px

### Spacing & Radii
- 8pt grid throughout
- Card radius: 16px
- Button radius: 12px
- Bottom sheet radius (top): 24px
- Touch targets: minimum 44pt

---

## File Structure (expo-router)

```
app/
  _layout.tsx          → Root layout, loads fonts, provides WebSocketProvider + TripProvider
  tabs/
    _layout.tsx        → <Tabs> with 2 tabs: Passenger, Driver
    passenger.tsx      → Passenger map screen
    driver.tsx         → Driver map screen
```

No auth required — uses mock user IDs. The `tabs/_layout.tsx` renders a `<Tabs>` navigator with exactly 2 tabs.

---

## Screens

### 1. Passenger Screen (`app/tabs/passenger.tsx`)

**Purpose:** Allows a passenger to see their location on a map, set origin/destination, request a trip, and track the driver in real-time.

**Layout (top to bottom):**
- **Full-screen map** (react-native-maps MapView) occupying entire screen behind all overlays
  - Shows user's current location (blue dot)
  - Origin marker (blue pin) — defaults to current location
  - Destination marker (red pin) — set via long-press on map
  - When trip is ACCEPTED or IN_PROGRESS: animated driver marker (car icon) with smooth coordinate interpolation
  - When both origin and destination set: draw a dashed polyline between them
- **Top status bar overlay** (absolute positioned, top safe area + 16px)
  - Frosted glass pill showing connection status: green dot + "Connected" or red dot + "Disconnected"
- **Bottom card overlay** (absolute positioned, bottom) — content changes based on trip state:

**Bottom Card States:**

#### State: IDLE (no active trip)
- Glass-effect card with 24px top radius
- **"Where to?"** heading (Poppins, 20px)
- Destination display: if destination set, show address/coordinates with an X button to clear; if not set, show "Long-press map to set destination" hint text
- Origin display: "Current Location" with blue dot indicator
- **"Request Trip"** button — gradient fill [`#007AFF`, `#0055D4`], full width, 52px height, disabled state (grayed out) when no destination is set
  - On press: scale 0.97 spring animation + haptic, sends STOMP message to `/app/trip.request`
  - Loading state: shows skeleton shimmer inside button while waiting for response

#### State: REQUESTED (waiting for driver)
- Card background pulses subtly (opacity animation 0.9→1.0 loop)
- Status badge: orange pill "LOOKING FOR DRIVER"
- Animated loading dots or shimmer bar
- "Searching for nearby drivers..." text
- Cancel button (outline style, `#FF3B30` border)

#### State: ACCEPTED (driver assigned)
- Status badge: blue pill "DRIVER ACCEPTED"
- Driver info row: car icon + "Driver #2" + "On the way"
- ETA placeholder: "Driver is heading to you"
- Map zooms to fit both passenger location and driver marker

#### State: IN_PROGRESS (ride ongoing)
- Status badge: green pill "IN PROGRESS"
- "Heading to destination" text
- Live distance/bearing indicator (computed from driver location to destination)
- Map follows driver marker

#### State: COMPLETED
- Status badge: gray pill "COMPLETED"
- "You've arrived!" heading with checkmark icon
- Trip summary: origin → destination
- "Done" button that resets state to IDLE, clears markers

**User Actions:**
- Long-press on map → sets destination marker, reverse geocode not needed (show lat/lng)
- Tap "Request Trip" → sends STOMP `/app/trip.request` with `{passengerId: 1, originLat, originLng, destinationLat, destinationLng}`
- Subscribes to `/topic/trips/{tripId}` after trip is created → receives status updates
- Subscribes to `/topic/trips/{tripId}/location` → receives driver GPS updates, animates marker

---

### 2. Driver Screen (`app/tabs/driver.tsx`)

**Purpose:** Allows a driver to go online, receive trip requests, accept/reject them, and broadcast GPS location during active trips.

**Layout (top to bottom):**
- **Full-screen map** (react-native-maps MapView)
  - Shows driver's current location (green dot/car marker)
  - When trip accepted: shows passenger pickup marker (blue) and destination marker (red)
  - Polyline from current location → pickup → destination
- **Top bar overlay** (absolute positioned)
  - Left: connection status pill (same as passenger but green accent)
  - Right: **Online/Offline toggle** — custom toggle switch
    - Offline: gray track, white thumb, "OFFLINE" label
    - Online: green track (`#34C759`), white thumb, "ONLINE" label, subtle glow animation
    - Toggle animates with spring physics
    - Going online: subscribes to `/topic/driver/notifications`
    - Going offline: unsubscribes, stops location broadcasting
- **Bottom card overlay** — content changes based on state:

**Bottom Card States:**

#### State: ONLINE_IDLE (online, no trip)
- Minimal card: "Waiting for trip requests..." with subtle pulse animation
- Green status dot

#### State: INCOMING_REQUEST (new trip notification received)
- **Bottom sheet slides up** with spring animation + haptic buzz
- Backdrop blur behind sheet
- Heading: "New Trip Request" (Poppins, 20px)
- Trip details card:
  - Pickup: lat/lng coordinates with blue pin icon
  - Destination: lat/lng coordinates with red pin icon
  - Estimated distance (straight-line calculation from coordinates)
- Two buttons side by side:
  - **"Accept"** — gradient fill [`#34C759`, `#28A745`], flex 2
    - Sends STOMP `/app/trip.accept/{tripId}` with `{driverId: 2}`
  - **"Reject"** — outline style, `#FF3B30` border, flex 1
    - Sends STOMP `/app/trip.reject/{tripId}` with `{driverId: 2}`
- Both buttons: scale 0.97 press animation + haptic
- Auto-dismiss after 30 seconds if no action (treat as reject)

#### State: ACTIVE_TRIP (trip accepted, driving)
- Status badge: green pill "ACTIVE TRIP"
- Pickup/destination info
- Trip status: "Heading to pickup" or "Heading to destination" based on trip status
- **"Start Trip"** button (when at pickup, transitions trip to IN_PROGRESS) — this is informational; the actual status comes from STOMP subscription
- GPS location sent every 3 seconds to `/app/location.update` with `{tripId, driverId: 2, latitude, longitude}`
- Map auto-centers on driver location

#### State: OFFLINE
- Card hidden or minimal "You're offline" message

**User Actions:**
- Toggle online/offline → subscribe/unsubscribe from notifications
- Accept trip → sends STOMP accept message, starts GPS broadcasting
- Reject trip → sends STOMP reject message, returns to ONLINE_IDLE
- GPS auto-broadcasts every 3 seconds when trip is active

---

## Navigation

- **Tab Navigator** with 2 tabs at bottom:
  1. **Passenger** tab — car icon, label "Passenger", active color `#007AFF`
  2. **Driver** tab — steering wheel icon, label "Driver", active color `#34C759`
- Tab bar: background `#1C1C1E`, border top `#3A3A3C`, height 60px + safe area
- No auth guards — app is immediately usable
- No stack navigation needed — everything happens within the two tab screens via overlay state changes

---

## Animation & Motion

- **Driver marker interpolation**: when new GPS coordinates arrive, animate marker from old position to new position over 2 seconds using `Animated.timing` with linear easing for smooth movement
- **Bottom card transitions**: slide up/down with spring animation (damping: 15, stiffness: 150)
- **Status badge transitions**: fade + scale in when status changes
- **Online toggle**: spring animation on thumb position
- **Button press**: all interactive buttons use `Animated.spring` scale to 0.97 on press-in, back to 1.0 on press-out
- **Incoming request sheet**: slides up from bottom with spring + backdrop blur fades in
- **Connection status**: green/red dot pulses gently
- **Respect reduced motion**: check `AccessibilityInfo.isReduceMotionEnabled`, skip animations if true

---

## Component Standards

- **Map**: full bleed, no padding, extends behind status bar
- **Overlay cards**: absolute positioned, `paddingHorizontal: 16`, glass effect with semi-transparent background (`rgba(44,44,46,0.85)`) and blur
- **Buttons**: minimum height 48px, border radius 12px, gradient for primary actions, outline for secondary/destructive
- **Status pills**: height 28px, border radius 14px, colored background at 20% opacity with solid text
- **Icons**: use `@expo/vector-icons` (MaterialCommunityIcons for car, map-marker, steering-wheel, etc.)
- **Loading states**: skeleton shimmer for cards, not spinners
- **Accessibility**: all buttons have accessibilityLabel, map markers have accessible descriptions, contrast ratio ≥ 4.5:1 on all text
