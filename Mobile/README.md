# Odo Mobile

Flutter mobile app intended to work in pair with a Web client.
Odo Mobile offers essential functionality of route tracking and 
planned routes accomplishing:
### Route tracking
A user can track his routes by simply pressing a `Track` button. 
As soon as a button is pressed, the track starts, relying on GPS 
and sending data to the API in real time
### Planned routes
A user can create a route in the mobile app using the plus button, add
waypoints on the map, preview and save the route, and optionally share it
in Social. Routes are synchronized with the web client. A user can select
any planned route, load it into the app and ride. If route's starting point is not in range of 75-100m
of user's location, an additional route is being planned to lead
a user to a planned route's starting point
### Territory capture
Users can capture territory around the map and compete with each
other: capture as much territory as possible, capture other's 
users territory and recapture it back. Using Odo Mobile when 
a user presses a `Capture` button the thrack begins. User should
make a relatively round trip finishing in range of minimally 75 
meters of starting point and covering at least 1 square kilometer
(it's roughly a square 32x32 meters). 

Open **Territories** in the navigation drawer to view synced captures.
Switch between **All riders** and **Mine**, then tap a zone to see who
captured it, its area, and the capture date.

## Run on a physical phone

### When using a local copy
1. Connect your device to a laptop and five it necessary confirmations
2. Run the command below and begin your interraction with the app
   ```sh
   flutter run --dart-define=API_BASE_URL=https://185.246.152.251/api
   ```

### When using an official release
You can download an official release of the app at [Odo Releases](https://github.com/Manmadeeers/Odo/releases)
