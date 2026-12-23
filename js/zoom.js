// Mouse-wheel zoom: exactly one half-level step per scroll gesture, centered on the mouse pointer.
// Many mice and touchpads send a burst of wheel events for a single notch, which made the map
// jump two or three levels. Here the first event zooms and the rest of that burst is ignored.
(function () {
  var STEP = 0.5;          // zoom change per notch
  var QUIET_MS = 350;      // events within this time belong to the same gesture
  var lastZoomAt = 0;

  map.scrollWheelZoom.disable();

  map.getContainer().addEventListener('wheel', function (e) {
    e.preventDefault();                        // keep the page from scrolling while over the map
    var now = Date.now();
    var sameGesture = now - lastZoomAt < QUIET_MS;
    lastZoomAt = now;                          // a continuing burst keeps extending the quiet time
    if (sameGesture || e.deltaY === 0) return;

    var target = map.getZoom() + (e.deltaY < 0 ? STEP : -STEP);
    target = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), target));
    map.setZoomAround(map.mouseEventToContainerPoint(e), target);
  }, { passive: false });
})();
