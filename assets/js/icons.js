/* ==========================================================================
   icons.js — tiny hand-drawn line icons rendered into canvas textures.
   Everything is drawn in a 100x100 box so the isometric tiles stay crisp.
   ========================================================================== */
(function () {
  "use strict";

  var ICONS = {
    feed: function (c) {
      [30, 50, 70].forEach(function (y) {
        c.beginPath();
        c.moveTo(16, y);
        c.lineTo(64, y);
        c.stroke();
      });
      c.beginPath();
      c.moveTo(64, 22);
      c.lineTo(84, 50);
      c.lineTo(64, 78);
      c.stroke();
    },
    db: function (c) {
      c.beginPath();
      c.ellipse(50, 28, 27, 9, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(23, 28);
      c.lineTo(23, 70);
      c.ellipse(50, 70, 27, 9, 0, Math.PI, 0, true);
      c.lineTo(77, 28);
      c.stroke();
      c.beginPath();
      c.ellipse(50, 49, 27, 9, 0, 0, Math.PI);
      c.stroke();
    },
    server: function (c) {
      [20, 56].forEach(function (y) {
        c.beginPath();
        c.roundRect(16, y, 68, 24, 5);
        c.stroke();
        c.beginPath();
        c.arc(28, y + 12, 3.4, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(40, y + 12);
        c.lineTo(70, y + 12);
        c.stroke();
      });
    },
    chart: function (c) {
      c.beginPath();
      c.moveTo(18, 16);
      c.lineTo(18, 82);
      c.lineTo(84, 82);
      c.stroke();
      c.beginPath();
      c.moveTo(24, 66);
      c.lineTo(38, 48);
      c.lineTo(50, 58);
      c.lineTo(64, 32);
      c.lineTo(80, 40);
      c.stroke();
      c.beginPath();
      c.arc(80, 40, 4, 0, Math.PI * 2);
      c.fill();
    },
    book: function (c) {
      c.beginPath();
      c.moveTo(50, 30);
      c.bezierCurveTo(40, 22, 26, 22, 16, 26);
      c.lineTo(16, 72);
      c.bezierCurveTo(28, 68, 40, 68, 50, 76);
      c.bezierCurveTo(60, 68, 72, 68, 84, 72);
      c.lineTo(84, 26);
      c.bezierCurveTo(72, 22, 60, 22, 50, 30);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(50, 30);
      c.lineTo(50, 76);
      c.stroke();
    },
    cpu: function (c) {
      c.beginPath();
      c.roundRect(24, 24, 52, 52, 6);
      c.stroke();
      c.beginPath();
      c.roundRect(40, 40, 20, 20, 3);
      c.stroke();
      for (var i = 0; i < 3; i++) {
        var o = 34 + i * 16;
        c.beginPath();
        c.moveTo(o, 14);
        c.lineTo(o, 24);
        c.moveTo(o, 76);
        c.lineTo(o, 86);
        c.moveTo(14, o);
        c.lineTo(24, o);
        c.moveTo(76, o);
        c.lineTo(86, o);
        c.stroke();
      }
    },
    shield: function (c) {
      c.beginPath();
      c.moveTo(50, 14);
      c.lineTo(80, 25);
      c.lineTo(80, 50);
      c.bezierCurveTo(80, 68, 66, 80, 50, 87);
      c.bezierCurveTo(34, 80, 20, 68, 20, 50);
      c.lineTo(20, 25);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(38, 50);
      c.lineTo(47, 60);
      c.lineTo(64, 40);
      c.stroke();
    },
    wallet: function (c) {
      c.beginPath();
      c.roundRect(14, 28, 72, 46, 7);
      c.stroke();
      c.beginPath();
      c.moveTo(14, 40);
      c.lineTo(86, 40);
      c.stroke();
      c.beginPath();
      c.arc(70, 57, 4.5, 0, Math.PI * 2);
      c.fill();
    },
    exchange: function (c) {
      c.beginPath();
      c.moveTo(16, 38);
      c.lineTo(80, 38);
      c.moveTo(68, 26);
      c.lineTo(82, 38);
      c.lineTo(68, 50);
      c.moveTo(84, 64);
      c.lineTo(20, 64);
      c.moveTo(32, 52);
      c.lineTo(18, 64);
      c.lineTo(32, 76);
      c.stroke();
    },
    risk: function (c) {
      c.beginPath();
      c.moveTo(50, 16);
      c.lineTo(86, 80);
      c.lineTo(14, 80);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(50, 38);
      c.lineTo(50, 58);
      c.stroke();
      c.beginPath();
      c.arc(50, 68, 3.6, 0, Math.PI * 2);
      c.fill();
    },
    robot: function (c) {
      c.beginPath();
      c.roundRect(22, 30, 56, 46, 10);
      c.stroke();
      c.beginPath();
      c.moveTo(50, 30);
      c.lineTo(50, 18);
      c.stroke();
      c.beginPath();
      c.arc(50, 14, 4, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(38, 50, 4.5, 0, Math.PI * 2);
      c.arc(62, 50, 4.5, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(38, 64);
      c.lineTo(62, 64);
      c.stroke();
    },
    clock: function (c) {
      c.beginPath();
      c.arc(50, 50, 32, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(50, 30);
      c.lineTo(50, 52);
      c.lineTo(66, 60);
      c.stroke();
    },
    layers: function (c) {
      [0, 16, 32].forEach(function (o) {
        c.beginPath();
        c.moveTo(50, 20 + o);
        c.lineTo(82, 36 + o);
        c.lineTo(50, 52 + o);
        c.lineTo(18, 36 + o);
        c.closePath();
        c.stroke();
      });
    },
    target: function (c) {
      [32, 20, 8].forEach(function (r) {
        c.beginPath();
        c.arc(50, 50, r, 0, Math.PI * 2);
        c.stroke();
      });
      c.beginPath();
      c.arc(50, 50, 3, 0, Math.PI * 2);
      c.fill();
    },
    alert: function (c) {
      c.beginPath();
      c.arc(50, 50, 32, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(50, 32);
      c.lineTo(50, 56);
      c.stroke();
      c.beginPath();
      c.arc(50, 68, 3.8, 0, Math.PI * 2);
      c.fill();
    },
    check: function (c) {
      c.beginPath();
      c.moveTo(22, 52);
      c.lineTo(42, 72);
      c.lineTo(80, 28);
      c.stroke();
    },
    grid: function (c) {
      [18, 54].forEach(function (x) {
        [18, 54].forEach(function (y) {
          c.beginPath();
          c.roundRect(x, y, 28, 28, 4);
          c.stroke();
        });
      });
    },
    flow: function (c) {
      c.beginPath();
      c.arc(22, 50, 9, 0, Math.PI * 2);
      c.arc(78, 26, 9, 0, Math.PI * 2);
      c.arc(78, 74, 9, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(31, 46);
      c.lineTo(69, 30);
      c.moveTo(31, 54);
      c.lineTo(69, 70);
      c.stroke();
    },
    scale: function (c) {
      c.beginPath();
      c.moveTo(50, 16);
      c.lineTo(50, 80);
      c.moveTo(24, 80);
      c.lineTo(76, 80);
      c.moveTo(18, 32);
      c.lineTo(82, 32);
      c.stroke();
      c.beginPath();
      c.arc(18, 32, 12, 0, Math.PI);
      c.arc(82, 32, 12, 0, Math.PI);
      c.stroke();
    },
    key: function (c) {
      c.beginPath();
      c.arc(34, 40, 14, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(44, 50);
      c.lineTo(78, 84);
      c.moveTo(66, 72);
      c.lineTo(76, 62);
      c.moveTo(74, 80);
      c.lineTo(84, 70);
      c.stroke();
    },
    globe: function (c) {
      c.beginPath();
      c.arc(50, 50, 32, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.ellipse(50, 50, 14, 32, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(18, 50);
      c.lineTo(82, 50);
      c.moveTo(24, 32);
      c.lineTo(76, 32);
      c.moveTo(24, 68);
      c.lineTo(76, 68);
      c.stroke();
    },
    lock: function (c) {
      c.beginPath();
      c.roundRect(22, 44, 56, 40, 7);
      c.stroke();
      c.beginPath();
      c.moveTo(34, 44);
      c.lineTo(34, 32);
      c.arc(50, 32, 16, Math.PI, 0);
      c.lineTo(66, 44);
      c.stroke();
      c.beginPath();
      c.arc(50, 62, 4, 0, Math.PI * 2);
      c.fill();
    },
    pulse: function (c) {
      c.beginPath();
      c.moveTo(12, 52);
      c.lineTo(32, 52);
      c.lineTo(42, 30);
      c.lineTo(56, 74);
      c.lineTo(66, 52);
      c.lineTo(88, 52);
      c.stroke();
    },
    coin: function (c) {
      c.beginPath();
      c.arc(50, 50, 32, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(50, 50, 20, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(50, 38);
      c.lineTo(50, 62);
      c.stroke();
    },
    bank: function (c) {
      c.beginPath();
      c.moveTo(50, 14);
      c.lineTo(86, 34);
      c.lineTo(14, 34);
      c.closePath();
      c.stroke();
      [26, 42, 58, 74].forEach(function (x) {
        c.beginPath();
        c.moveTo(x, 40);
        c.lineTo(x, 74);
        c.stroke();
      });
      c.beginPath();
      c.moveTo(18, 82);
      c.lineTo(82, 82);
      c.stroke();
    },
    terminal: function (c) {
      c.beginPath();
      c.roundRect(14, 22, 72, 56, 7);
      c.stroke();
      c.beginPath();
      c.moveTo(28, 42);
      c.lineTo(40, 52);
      c.lineTo(28, 62);
      c.moveTo(48, 64);
      c.lineTo(70, 64);
      c.stroke();
    },
    box: function (c) {
      c.beginPath();
      c.moveTo(50, 14);
      c.lineTo(84, 32);
      c.lineTo(84, 68);
      c.lineTo(50, 86);
      c.lineTo(16, 68);
      c.lineTo(16, 32);
      c.closePath();
      c.moveTo(16, 32);
      c.lineTo(50, 50);
      c.lineTo(84, 32);
      c.moveTo(50, 50);
      c.lineTo(50, 86);
      c.stroke();
    },
    link: function (c) {
      c.beginPath();
      c.roundRect(14, 38, 44, 24, 12);
      c.stroke();
      c.beginPath();
      c.roundRect(42, 38, 44, 24, 12);
      c.stroke();
    },
    search: function (c) {
      c.beginPath();
      c.arc(44, 44, 22, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(60, 60);
      c.lineTo(82, 82);
      c.stroke();
    },
    filter: function (c) {
      c.beginPath();
      c.moveTo(16, 24);
      c.lineTo(84, 24);
      c.lineTo(58, 54);
      c.lineTo(58, 80);
      c.lineTo(42, 72);
      c.lineTo(42, 54);
      c.closePath();
      c.stroke();
    },
    split: function (c) {
      c.beginPath();
      c.moveTo(16, 50);
      c.lineTo(44, 50);
      c.moveTo(44, 50);
      c.lineTo(66, 26);
      c.lineTo(84, 26);
      c.moveTo(44, 50);
      c.lineTo(66, 74);
      c.lineTo(84, 74);
      c.stroke();
      c.beginPath();
      c.arc(16, 50, 6, 0, Math.PI * 2);
      c.fill();
    },
    flag: function (c) {
      c.beginPath();
      c.moveTo(28, 84);
      c.lineTo(28, 16);
      c.lineTo(78, 30);
      c.lineTo(28, 46);
      c.stroke();
    }
  };

  function draw(ctx, name, color, size) {
    var fn = ICONS[name] || ICONS.box;
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.scale(size / 100, size / 100);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    fn(ctx);
    ctx.restore();
  }

  window.QD_ICONS = { draw: draw, names: Object.keys(ICONS) };
})();