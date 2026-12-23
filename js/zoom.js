// Smoother mouse-wheel zoom: one wheel notch = half a zoom level (it was 0.75, which felt like a double jump).
// Leaflet reads these options each time the wheel is used, so setting them after the map is created works.
map.options.wheelPxPerZoomLevel = 110;
map.options.wheelDebounceTime = 60;
