window.requestAnimationFrame =
    window.__requestAnimationFrame ||
    window.requestAnimationFrame ||
    window.webkitRequestAnimationFrame ||
    window.mozRequestAnimationFrame ||
    window.oRequestAnimationFrame ||
    window.msRequestAnimationFrame ||
    (function () {
        return function (callback, element) {
            var lastTime = element.__lastTime;
            if (lastTime === undefined) lastTime = 0;
            var currTime = Date.now();
            var timeToCall = Math.max(1, 33 - (currTime - lastTime));
            window.setTimeout(callback, timeToCall);
            element.__lastTime = currTime + timeToCall;
        };
    })();

window.isDevice = (/android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(
    (navigator.userAgent || navigator.vendor || window.opera).toLowerCase()
));

var loaded = false;

var init = function () {
    if (loaded) return;
    loaded = true;

    var mobile = window.isDevice;
    var canvas = document.getElementById('heart');
    var ctx = canvas.getContext('2d');
    var rand = Math.random;

    var width, height, heartPointsCount, pointsOrigin, targetPoints, particles;
    var dr = mobile ? 0.3 : 0.1;
    var traceCount = mobile ? 20 : 50;
    var time = 0;
    var animId;
    var config = { traceK: 0.4, timeDelta: 0.01 };

    // Returns the scale so the heart fits ~70% of the smallest screen dimension
    function getScale() {
        // The heart raw coords: x in [-1,1], y in roughly [-17,5] range
        // At sx=210, sy=13: heart is ~420px wide and ~280px tall
        // We base scale on min(width, height) so it always fits
        return Math.min(width, height) * 0.35;
    }

    function evalHeart(i) {
        return [
            Math.pow(Math.sin(i), 3),
            -(15 * Math.cos(i) - 5 * Math.cos(2*i) - 2 * Math.cos(3*i) - Math.cos(4*i))
        ];
    }

    function buildPoints() {
        pointsOrigin = [];
        var s = getScale();
        // sy/sx ratio kept from original (13/210 ≈ 0.062)
        var ratioY = 13 / 210;
        var scales = [1, 0.714, 0.429]; // 210/210, 150/210, 90/210
        for (var si = 0; si < scales.length; si++) {
            var sx = s * scales[si];
            var sy = sx * ratioY;
            for (var i = 0; i < Math.PI * 2; i += dr) {
                var h = evalHeart(i);
                pointsOrigin.push([sx * h[0], sy * h[1]]);
            }
        }
        heartPointsCount = pointsOrigin.length;
        targetPoints = new Array(heartPointsCount);
    }

    function buildParticles() {
        particles = [];
        for (var i = 0; i < heartPointsCount; i++) {
            var x = rand() * width;
            var y = rand() * height;
            var p = {
                vx: 0, vy: 0,
                speed: rand() + 5,
                q: ~~(rand() * heartPointsCount),
                D: 2 * (i % 2) - 1,
                force: 0.2 * rand() + 0.7,
                f: 'hsla(0,' + ~~(40*rand()+100) + '%,' + ~~(60*rand()+20) + '%,.3)',
                trace: []
            };
            for (var k = 0; k < traceCount; k++) p.trace[k] = { x: x, y: y };
            particles.push(p);
        }
    }

    function setup() {
        canvas.width  = window.innerWidth;
        canvas.height = window.innerHeight;
        width  = canvas.width;
        height = canvas.height;
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.fillRect(0, 0, width, height);
        buildPoints();
        buildParticles();
    }

    function pulse(kx, ky) {
        for (var i = 0; i < pointsOrigin.length; i++) {
            targetPoints[i] = [
                kx * pointsOrigin[i][0] + width  / 2,
                ky * pointsOrigin[i][1] + height / 2
            ];
        }
    }

    function loop() {
        var n = -Math.cos(time);
        pulse((1 + n) * 0.5, (1 + n) * 0.5);
        time += (Math.sin(time) < 0 ? 9 : (n > 0.8) ? 0.2 : 1) * config.timeDelta;

        ctx.fillStyle = 'rgba(0,0,0,.1)';
        ctx.fillRect(0, 0, width, height);

        for (var i = particles.length; i--;) {
            var u = particles[i];
            if (u.q >= heartPointsCount) u.q = ~~(rand() * heartPointsCount);
            var q  = targetPoints[u.q];
            if (!q) continue;

            var dx  = u.trace[0].x - q[0];
            var dy  = u.trace[0].y - q[1];
            var len = Math.sqrt(dx*dx + dy*dy);

            if (len < 10) {
                if (rand() > 0.95) {
                    u.q = ~~(rand() * heartPointsCount);
                } else {
                    if (rand() > 0.99) u.D *= -1;
                    u.q += u.D;
                    u.q %= heartPointsCount;
                    if (u.q < 0) u.q += heartPointsCount;
                }
            }

            if (len > 0) {
                u.vx += -dx / len * u.speed;
                u.vy += -dy / len * u.speed;
            }
            u.trace[0].x += u.vx;
            u.trace[0].y += u.vy;
            u.vx *= u.force;
            u.vy *= u.force;

            for (var k = 0; k < u.trace.length - 1;) {
                var T = u.trace[k];
                var N = u.trace[++k];
                N.x -= config.traceK * (N.x - T.x);
                N.y -= config.traceK * (N.y - T.y);
            }

            ctx.fillStyle = u.f;
            for (var k = 0; k < u.trace.length; k++) {
                ctx.fillRect(u.trace[k].x, u.trace[k].y, 1, 1);
            }
        }

        animId = window.requestAnimationFrame(loop, canvas);
    }

    var resizeTimer;
    function onResize() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            cancelAnimationFrame(animId);
            time = 0;
            setup();
            loop();
        }, 200);
    }

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(onResize, 350);
    });

    setup();
    loop();
};

var s = document.readyState;
if (s === 'complete' || s === 'loaded' || s === 'interactive') init();
else document.addEventListener('DOMContentLoaded', init, false);
