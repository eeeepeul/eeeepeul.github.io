// Runs before anything else on every page (inlined in the head by app/layout.tsx, and loaded by the pages of
// public/panels/ from public/render-budget.js, which is this same script; tests/render-budget.test.mjs keeps the two
// alike). It keeps a large or fast desktop screen from asking more of the computer than a laptop does, without
// changing what is drawn:
// - The pages are fitted to the window, so on a desktop's large sharp screen (a 4K or 5K monitor) every moving
//   picture would be worked out for two to four times the pixels a laptop's needs, and the graphics card could not
//   keep up. Every script sizes its pictures by devicePixelRatio, so past 2880 pixels across (a laptop 1440 wide,
//   at twice its points) that ratio is told smaller, keeping the pictures near a laptop's count of pixels (never under
//   0.75 of a point). Up to that size nothing changes.
// - A monitor of 120 Hz or more would have every moving picture drawn two or more times as often as a common one.
//   The frames given to the page's animations are kept to about 60 a second (a frame comes at least 10 ms after the
//   last one); at 60 Hz every frame is given, as before.
export const RENDER_BUDGET_SCRIPT = `(function () {
  if (window.__renderBudget) return
  window.__renderBudget = true
  var ACROSS = 2880
  var FLOOR = 0.75
  var own = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') || Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio')
  var screenRatio = function () {
    var value = own && own.get ? own.get.call(window) : own && own.value
    return value || 1
  }
  var width = function () {
    try {
      return window.top.innerWidth || window.innerWidth
    } catch (error) {
      return window.innerWidth
    }
  }
  try {
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      get: function () {
        var ratio = screenRatio()
        var across = width() * ratio
        return across > ACROSS ? Math.max(FLOOR, Math.min(ratio, (ratio * ACROSS) / across)) : ratio
      },
    })
  } catch (error) {}

  var nativeRequest = window.requestAnimationFrame && window.requestAnimationFrame.bind(window)
  if (!nativeRequest) return
  var waiting = new Map()
  var nextId = 1
  var pending = 0
  var last = 0
  var run = function (time) {
    pending = 0
    if (last && time - last < 10) {
      pending = nativeRequest(run)
      return
    }
    last = time
    var due = waiting
    waiting = new Map()
    due.forEach(function (callback) {
      try {
        callback(time)
      } catch (error) {
        setTimeout(function () {
          throw error
        })
      }
    })
  }
  window.requestAnimationFrame = function (callback) {
    var id = nextId++
    waiting.set(id, callback)
    if (!pending) pending = nativeRequest(run)
    return id
  }
  window.cancelAnimationFrame = function (id) {
    waiting.delete(id)
  }
})();`
