(function () {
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
})();
