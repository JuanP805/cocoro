var settings = {
  particles: {
    length: 10000,
    duration: 4,
    velocity: 80,
    effect: -1.3,
    size: 8,
  },
  // Partículas extra que se alejan hacia los bordes y pierden brillo
  sparks: {
    length: 8000,   // máximo de partículas vivas
    rate: 700,      // partículas nuevas por segundo
    minLife: 8,     // segundos de vida (mín)
    maxLife: 13,    // segundos de vida (máx)
    minSpeed: 30,   // velocidad inicial (mín)
    maxSpeed: 110,  // velocidad inicial (máx)
    accel: 0.2,     // aceleración: mientras más alto, más rápido llegan a los bordes
    spread: 0.35,   // desviación aleatoria de la dirección (radianes)
    size: 14,       // tamaño del brillo
  },
};

(function () {
  var b = 0;
  var c = ["ms", "moz", "webkit", "o"];
  for (var a = 0; a < c.length && !window.requestAnimationFrame; ++a) {
    window.requestAnimationFrame = window[c[a] + "RequestAnimationFrame"];
    window.cancelAnimationFrame =
      window[c[a] + "CancelAnimationFrame"] ||
      window[c[a] + "CancelRequestAnimationFrame"];
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = function (h, e) {
      var d = new Date().getTime();
      var f = Math.max(0, 16 - (d - b));
      var g = window.setTimeout(function () {
        h(d + f);
      }, f);
      b = d + f;
      return g;
    };
  }
  if (!window.cancelAnimationFrame) {
    window.cancelAnimationFrame = function (d) {
      clearTimeout(d);
    };
  }
})();

var Point = (function () {
  function Point(x, y) {
    this.x = typeof x !== "undefined" ? x : 0;
    this.y = typeof y !== "undefined" ? y : 0;
  }
  Point.prototype.clone = function () {
    return new Point(this.x, this.y);
  };
  Point.prototype.length = function (length) {
    if (typeof length == "undefined") {
      return Math.sqrt(this.x * this.x + this.y * this.y);
    }
    this.normalize();
    this.x *= length;
    this.y *= length;
    return this;
  };
  Point.prototype.normalize = function () {
    var length = this.length();
    this.x /= length;
    this.y /= length;
    return this;
  };
  return Point;
})();

var Particle = (function () {
  function Particle() {
    this.position = new Point();
    this.velocity = new Point();
    this.acceleration = new Point();
    this.age = 0;
  }
  Particle.prototype.initialize = function (x, y, dx, dy) {
    this.position.x = x;
    this.position.y = y;
    this.velocity.x = dx;
    this.velocity.y = dy;
    this.acceleration.x = dx * settings.particles.effect;
    this.acceleration.y = dy * settings.particles.effect;
    this.age = 0;
  };
  Particle.prototype.update = function (deltaTime) {
    this.position.x += this.velocity.x * deltaTime;
    this.position.y += this.velocity.y * deltaTime;
    this.velocity.x += this.acceleration.x * deltaTime;
    this.velocity.y += this.acceleration.y * deltaTime;
    this.age += deltaTime;
  };
  Particle.prototype.draw = function (context, image) {
    function ease(t) {
      return --t * t * t + 1;
    }
    var size = image.width * ease(this.age / settings.particles.duration);
    context.globalAlpha = 1 - this.age / settings.particles.duration;
    context.drawImage(
      image,
      this.position.x - size / 2,
      this.position.y - size / 2,
      size,
      size
    );
  };
  return Particle;
})();

var ParticlePool = (function () {
  var particles,
    firstActive = 0,
    firstFree = 0,
    duration = settings.particles.duration;

  function ParticlePool(length) {
    particles = new Array(length);
    for (var i = 0; i < particles.length; i++) {
      particles[i] = new Particle();
    }
  }
  ParticlePool.prototype.add = function (x, y, dx, dy) {
    particles[firstFree].initialize(x, y, dx, dy);
    firstFree++;
    if (firstFree == particles.length) firstFree = 0;
    if (firstActive == firstFree) firstActive++;
    if (firstActive == particles.length) firstActive = 0;
  };
  ParticlePool.prototype.update = function (deltaTime) {
    var i;
    if (firstActive < firstFree) {
      for (i = firstActive; i < firstFree; i++) {
        particles[i].update(deltaTime);
      }
    }
    if (firstFree < firstActive) {
      for (i = firstActive; i < particles.length; i++) {
        particles[i].update(deltaTime);
      }
      for (i = 0; i < firstFree; i++) {
        particles[i].update(deltaTime);
      }
    }
    while (particles[firstActive].age >= duration && firstActive != firstFree) {
      firstActive++;
      if (firstActive == particles.length) firstActive = 0;
    }
  };
  ParticlePool.prototype.draw = function (context, image) {
    var i;
    if (firstActive < firstFree) {
      for (i = firstActive; i < firstFree; i++) {
        particles[i].draw(context, image);
      }
    }
    if (firstFree < firstActive) {
      for (i = firstActive; i < particles.length; i++) {
        particles[i].draw(context, image);
      }
      for (i = 0; i < firstFree; i++) {
        particles[i].draw(context, image);
      }
    }
  };
  return ParticlePool;
})();

// ---- Partículas que viajan hacia los bordes y se van apagando ----
var SparkPool = (function () {
  var cfg = settings.sparks;
  var N = cfg.length;
  var px = new Float32Array(N), py = new Float32Array(N);
  var vx = new Float32Array(N), vy = new Float32Array(N);
  var age = new Float32Array(N), life = new Float32Array(N);
  var size = new Float32Array(N);
  var alive = new Uint8Array(N);
  var head = 0;

  function SparkPool() {}

  SparkPool.prototype.add = function (x, y, dirX, dirY) {
    // dirección hacia afuera con un poco de desviación aleatoria
    var angle = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 2 * cfg.spread;
    var speed = cfg.minSpeed + Math.random() * (cfg.maxSpeed - cfg.minSpeed);
    var i = head;
    head = (head + 1) % N;
    px[i] = x;
    py[i] = y;
    vx[i] = Math.cos(angle) * speed;
    vy[i] = Math.sin(angle) * speed;
    age[i] = 0;
    life[i] = cfg.minLife + Math.random() * (cfg.maxLife - cfg.minLife);
    size[i] = cfg.size * (0.4 + Math.random() * 0.8);
    alive[i] = 1;
  };

  SparkPool.prototype.update = function (dt) {
    var grow = 1 + cfg.accel * dt;
    for (var i = 0; i < N; i++) {
      if (!alive[i]) continue;
      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
      vx[i] *= grow;
      vy[i] *= grow;
      age[i] += dt;
      if (age[i] >= life[i]) alive[i] = 0;
    }
  };

  SparkPool.prototype.draw = function (context, glow) {
    for (var i = 0; i < N; i++) {
      if (!alive[i]) continue;
      var t = 1 - age[i] / life[i]; // 1 -> 0
      var s = size[i] * (0.5 + 0.5 * t);
      context.globalAlpha = t * t; // pierde brillo poco a poco
      context.drawImage(glow, px[i] - s / 2, py[i] - s / 2, s, s);
    }
  };

  return SparkPool;
})();

(function (canvas) {
  var context = canvas.getContext("2d"),
    particles = new ParticlePool(settings.particles.length),
    sparks = new SparkPool(),
    particleRate = settings.particles.length / settings.particles.duration,
    time;

  function pointOnHeart(t) {
    return new Point(
      160 * Math.pow(Math.sin(t), 3),
      130 * Math.cos(t) -
        50 * Math.cos(2 * t) -
        20 * Math.cos(3 * t) -
        10 * Math.cos(4 * t) +
        25
    );
  }

  var image = (function () {
    var canvas = document.createElement("canvas"),
      context = canvas.getContext("2d");
    canvas.width = settings.particles.size;
    canvas.height = settings.particles.size;

    function to(t) {
      var point = pointOnHeart(t);
      point.x =
        settings.particles.size / 2 + (point.x * settings.particles.size) / 350;
      point.y =
        settings.particles.size / 2 - (point.y * settings.particles.size) / 350;
      return point;
    }

    context.beginPath();
    var t = -Math.PI;
    var point = to(t);
    context.moveTo(point.x, point.y);
    while (t < Math.PI) {
      t += 0.01;
      point = to(t);
      context.lineTo(point.x, point.y);
    }
    context.closePath();
    context.fillStyle = "#f50b02";
    context.fill();

    var image = new Image();
    image.src = canvas.toDataURL();
    return image;
  })();

  // Sprite de brillo suave (punto con degradado) para las partículas que se alejan
  var glow = (function () {
    var c = document.createElement("canvas");
    c.width = c.height = 32;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255, 220, 220, 1)");
    grad.addColorStop(0.25, "rgba(255, 70, 70, 0.8)");
    grad.addColorStop(1, "rgba(245, 11, 2, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return c;
  })();

  function render() {
    requestAnimationFrame(render);

    var newTime = new Date().getTime() / 1000,
      deltaTime = Math.min(newTime - (time || newTime), 0.1);
    time = newTime;

    context.clearRect(0, 0, canvas.width, canvas.height);

    var cx = canvas.width / 2,
      cy = canvas.height / 2;

    // Partículas originales del corazón
    var amount = particleRate * deltaTime;
    for (var i = 0; i < amount; i++) {
      var pos = pointOnHeart(Math.PI - 2 * Math.PI * Math.random());
      var dir = pos.clone().length(settings.particles.velocity);
      particles.add(cx + pos.x, cy - pos.y, dir.x, -dir.y);
    }

    // Partículas nuevas: salen del contorno y se van hacia los bordes
    var sparkAmount = settings.sparks.rate * deltaTime;
    for (var j = 0; j < sparkAmount; j++) {
      var p = pointOnHeart(Math.PI - 2 * Math.PI * Math.random());
      var sx = cx + p.x,
        sy = cy - p.y;
      sparks.add(sx, sy, sx - cx, sy - (cy - 10));
    }

    particles.update(deltaTime);
    sparks.update(deltaTime);

    // Primero el brillo que se aleja (mezcla aditiva), luego el corazón
    context.globalCompositeOperation = "lighter";
    sparks.draw(context, glow);
    context.globalCompositeOperation = "source-over";
    particles.draw(context, image);
    context.globalAlpha = 1;
  }

  function onResize() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
  }
  window.onresize = onResize;

  setTimeout(function () {
    onResize();
    render();
  }, 10);
})(document.getElementById("pinkboard"));

// ---- Música automática (carpeta "musica", archivo "cancion") ----
(function () {
  var player = document.getElementById("player"),
    hint = document.getElementById("hint"),
    events = ["pointerdown", "touchstart", "keydown", "click"];

  player.volume = 0.8;

  function stopWaiting() {
    hint.style.display = "none";
    events.forEach(function (e) {
      window.removeEventListener(e, tryPlay);
    });
  }

  function tryPlay() {
    var p = player.play();
    if (p && p.then) p.then(stopWaiting).catch(function () {});
  }

  // Intento 1: que suene sola apenas se abre la página
  var first = player.play();
  if (first && first.then) {
    first.then(stopWaiting).catch(function () {
      // El navegador bloqueó el sonido automático: arranca con el primer toque/clic/tecla
      hint.style.display = "block";
      events.forEach(function (e) {
        window.addEventListener(e, tryPlay);
      });
    });
  }
})();
