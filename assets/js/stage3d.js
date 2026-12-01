/* ==========================================================================
   stage3d.js — a small isometric diagram engine built on three.js.

   A scene is plain data:

     { nodes: [{ id, x, z, color, glyph, label, hidden, info }],
       links: [{ from, to }] }

   The engine renders extruded "tiles" on a dotted paper plane, animates
   packets along the links, supports orbit/zoom, hover lift + tooltip, click
   to inspect, and step-driven reveals (hidden tiles appear only when the
   reader clicks their pulsing "+" hotspot).
   ========================================================================== */
(function () {
  "use strict";

  var TILE_VARS = {
    sand: "--sand-tile",
    green: "--green-tile",
    violet: "--violet-tile",
    orange: "--orange-tile",
    blue: "--blue-tile",
    rose: "--rose-tile",
    teal: "--teal-tile",
    olive: "--olive-tile"
  };
  var ACCENT_VARS = {
    sand: "--rust",
    green: "--green-3",
    violet: "--violet-3",
    orange: "--rust-2",
    blue: "--blue-3",
    rose: "--rust",
    teal: "--green-3",
    olive: "--green-3"
  };

  var GAP = 2.25; // grid spacing in world units
  var W = 1.5; // tile width / depth
  var H = 0.82; // tile height

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function shade(hex, amt) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    var r = (n >> 16) & 255,
      g = (n >> 8) & 255,
      b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r + 255 * amt)));
    g = Math.max(0, Math.min(255, Math.round(g + 255 * amt)));
    b = Math.max(0, Math.min(255, Math.round(b + 255 * amt)));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function Stage3D(container, spec, opts) {
    this.container = container;
    this.spec = spec || { nodes: [], links: [] };
    this.opts = opts || {};
    this.nodes = [];
    this.nodeById = {};
    this.links = [];
    this.revealed = new Set();
    this.focus = new Set();
    this.step = null;
    this.selected = null;
    this.hovered = null;
    this.theta = Math.PI * 0.25;
    this.phi = 0.92;
    this.thetaT = this.theta;
    this.phiT = this.phi;
    this.zoom = 1;
    this.zoomT = 1;
    this.radius = 26;
    this.pointer = { down: false, moved: false, x: 0, y: 0 };
    this._raf = 0;
    this._clock = new THREE.Clock();
    this._tmpV = new THREE.Vector3();

    this._initRenderer();
    this._build();
    this._bind();
    this._resize();
    this._loop();
  }

  Stage3D.prototype._initRenderer = function () {
    var r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    if ("outputColorSpace" in r) r.outputColorSpace = THREE.SRGBColorSpace;
    r.domElement.setAttribute("aria-hidden", "true");
    this.container.appendChild(r.domElement);
    this.renderer = r;

    var scene = new THREE.Scene();
    this.scene = scene;

    var aspect = 1;
    var view = 9.2;
    var cam = new THREE.OrthographicCamera(
      (-view * aspect) / 2,
      (view * aspect) / 2,
      view / 2,
      -view / 2,
      0.1,
      200
    );
    cam.position.set(14, 14, 14);
    cam.lookAt(0, 0.3, 0);
    this.camera = cam;
    this.viewSize = view;

    var hemi = new THREE.HemisphereLight(0xfff8ee, 0x503c23, 1.15);
    scene.add(hemi);
    var dir = new THREE.DirectionalLight(0xfff4e2, 2.1);
    dir.position.set(7, 14, 9);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -14;
    dir.shadow.camera.right = 14;
    dir.shadow.camera.top = 14;
    dir.shadow.camera.bottom = -14;
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 60;
    dir.shadow.bias = -0.0012;
    dir.shadow.normalBias = 0.02;
    scene.add(dir);
    this.dir = dir;

    var fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
    fill.position.set(-8, 6, -6);
    scene.add(fill);

    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    scene.add(ground);
    this.ground = ground;

    this.raycaster = new THREE.Raycaster();
    this.pickMeshes = [];
  };

  Stage3D.prototype._makeTexture = function (node) {
    var tile = cssVar(TILE_VARS[node.color] || "--green-tile");
    var ink = cssVar("--ink");
    var size = 256;
    var cv = document.createElement("canvas");
    cv.width = cv.height = size;
    var ctx = cv.getContext("2d");
    ctx.fillStyle = tile;
    ctx.fillRect(0, 0, size, size);

    var gcv = document.createElement("canvas");
    gcv.width = gcv.height = size;
    var gctx = gcv.getContext("2d");
    window.QD_ICONS.draw(gctx, node.glyph || "box", ink, size);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(gcv, size * 0.19, size * 0.19, size * 0.62, size * 0.62);
    ctx.globalAlpha = 1;

    var tex = new THREE.CanvasTexture(cv);
    if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  Stage3D.prototype._build = function () {
    var self = this;
    var edgeColor = cssVar("--edge");
    var lineColor = cssVar("--line-strong");

    (this.spec.nodes || []).forEach(function (n) {
      var tile = cssVar(TILE_VARS[n.color] || "--green-tile");
      var side = new THREE.MeshStandardMaterial({
        color: shade(tile, -0.05),
        roughness: 0.92,
        metalness: 0
      });
      var top = new THREE.MeshStandardMaterial({
        map: self._makeTexture(n),
        roughness: 0.88,
        metalness: 0
      });
      var geo = new THREE.BoxGeometry(W, H, W);
      var mesh = new THREE.Mesh(geo, [side, side, top, side, side, side]);
      mesh.position.y = H / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.nodeId = n.id;

      var edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({
          color: edgeColor,
          transparent: true,
          opacity: 0.32
        })
      );
      edges.position.y = H / 2;

      var group = new THREE.Group();
      group.position.set(n.x * GAP, 0, n.z * GAP);
      group.add(mesh);
      group.add(edges);
      self.scene.add(group);

      var ring = new THREE.Mesh(
        new THREE.RingGeometry(1.02, 1.14, 4),
        new THREE.MeshBasicMaterial({
          color: cssVar(ACCENT_VARS[n.color] || "--green-3"),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 4;
      ring.position.y = 0.015;
      group.add(ring);

      var rec = {
        spec: n,
        group: group,
        mesh: mesh,
        edges: edges,
        ring: ring,
        mats: [side, top],
        tile: tile,
        lift: 0,
        liftT: 0,
        scale: 1,
        scaleT: 1,
        dim: 1,
        dimT: 1,
        ringOn: false,
        appear: n.hidden ? 0 : 1
      };
      self.nodes.push(rec);
      self.nodeById[n.id] = rec;
      self.pickMeshes.push(mesh);
      if (n.hidden) group.visible = false;
    });

    (this.spec.links || []).forEach(function (l, i) {
      var a = self.nodeById[l.from];
      var b = self.nodeById[l.to];
      if (!a || !b) return;
      var ax = a.spec.x * GAP,
        az = a.spec.z * GAP;
      var bx = b.spec.x * GAP,
        bz = b.spec.z * GAP;
      var dx = bx - ax,
        dz = bz - az;
      var len = Math.sqrt(dx * dx + dz * dz);
      var geo = new THREE.BoxGeometry(len, 0.045, 0.075);
      var mat = new THREE.MeshStandardMaterial({
        color: lineColor,
        roughness: 1,
        transparent: true,
        opacity: 0.9
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((ax + bx) / 2, 0.055, (az + bz) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      self.scene.add(mesh);

      var packets = [];
      var count = l.packets || 2;
      for (var k = 0; k < count; k++) {
        var p = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.16, 0.16),
          new THREE.MeshStandardMaterial({
            color: cssVar("--rust"),
            roughness: 0.6,
            emissive: cssVar("--rust"),
            emissiveIntensity: 0.25
          })
        );
        p.visible = false;
        p.userData.t = k / count;
        self.scene.add(p);
        packets.push(p);
      }
      self.links.push({
        spec: l,
        a: a,
        b: b,
        mesh: mesh,
        mat: mat,
        packets: packets,
        ax: ax,
        az: az,
        bx: bx,
        bz: bz
      });
    });

    this._buildHotspots();
  };

  Stage3D.prototype._buildHotspots = function () {
    var self = this;
    this.hotspots = {};
    (this.spec.nodes || []).forEach(function (n) {
      if (!n.hidden) return;
      var el = document.createElement("button");
      el.type = "button";
      el.className = "hotspot";
      el.textContent = "+";
      el.dataset.label = n.label || "Reveal";
      el.setAttribute("aria-label", "Reveal " + (n.label || n.id));
      el.hidden = true;
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        self.reveal(n.id);
      });
      self.container.appendChild(el);
      self.hotspots[n.id] = el;
    });
  };

  Stage3D.prototype._bind = function () {
    var self = this;
    var el = this.renderer.domElement;

    el.addEventListener("pointerdown", function (e) {
      self.pointer.down = true;
      self.pointer.moved = false;
      self.pointer.x = e.clientX;
      self.pointer.y = e.clientY;
      el.classList.add("is-dragging");
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
    });

    el.addEventListener("pointermove", function (e) {
      if (self.pointer.down) {
        var dx = e.clientX - self.pointer.x;
        var dy = e.clientY - self.pointer.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) self.pointer.moved = true;
        self.thetaT -= dx * 0.0062;
        self.phiT = Math.max(0.32, Math.min(1.32, self.phiT - dy * 0.005));
        self.pointer.x = e.clientX;
        self.pointer.y = e.clientY;
      } else {
        self._hover(e.clientX, e.clientY);
      }
    });

    function up(e) {
      if (!self.pointer.down) return;
      self.pointer.down = false;
      el.classList.remove("is-dragging");
      if (!self.pointer.moved) self._pick(e.clientX, e.clientY);
    }
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", function () {
      self.pointer.down = false;
      el.classList.remove("is-dragging");
      self._setHover(null);
    });

    el.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        self.zoomT = Math.max(0.55, Math.min(2.6, self.zoomT * Math.exp(-e.deltaY * 0.0014)));
      },
      { passive: false }
    );

    this._ro = new ResizeObserver(function () {
      self._resize();
    });
    this._ro.observe(this.container);
  };

  Stage3D.prototype._ndc = function (cx, cy) {
    var r = this.renderer.domElement.getBoundingClientRect();
    return {
      x: ((cx - r.left) / r.width) * 2 - 1,
      y: -((cy - r.top) / r.height) * 2 + 1
    };
  };

  Stage3D.prototype._hit = function (cx, cy) {
    var p = this._ndc(cx, cy);
    this.raycaster.setFromCamera(p, this.camera);
    var hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    for (var i = 0; i < hits.length; i++) {
      var id = hits[i].object.userData.nodeId;
      var rec = this.nodeById[id];
      if (rec && rec.group.visible) return rec;
    }
    return null;
  };

  Stage3D.prototype._hover = function (cx, cy) {
    var rec = this._hit(cx, cy);
    if (rec !== this.hovered) {
      this._setHover(rec);
      this.opts.onHover &&
        this.opts.onHover(rec ? rec.spec : null, cx, cy);
    } else if (rec) {
      this.opts.onHover && this.opts.onHover(rec.spec, cx, cy);
    }
  };

  Stage3D.prototype._setHover = function (rec) {
    if (this.hovered === rec) return;
    if (this.hovered) {
      this.hovered.liftT = 0;
      this.hovered.scaleT = 1;
      this.hovered.edges.material.opacity = 0.32;
    }
    this.hovered = rec;
    if (rec) {
      rec.liftT = 0.16;
      rec.scaleT = 1.045;
      rec.edges.material.opacity = 0.85;
      this.renderer.domElement.classList.add("is-hovering");
    } else {
      this.renderer.domElement.classList.remove("is-hovering");
      this.opts.onHover && this.opts.onHover(null, 0, 0);
    }
  };

  Stage3D.prototype._pick = function (cx, cy) {
    var rec = this._hit(cx, cy);
    this.select(rec ? rec.spec.id : null);
  };

  Stage3D.prototype.select = function (id) {
    this.selected = id;
    this.opts.onSelect && this.opts.onSelect(id ? this.nodeById[id].spec : null);
  };

  Stage3D.prototype.reveal = function (id) {
    if (this.revealed.has(id)) return;
    var rec = this.nodeById[id];
    if (!rec) return;
    this.revealed.add(id);
    rec.appear = 0.001;
    rec.group.visible = true;
    rec.scaleT = 1;
    if (this.hotspots[id]) this.hotspots[id].hidden = true;
    this.opts.onReveal && this.opts.onReveal(rec.spec);
    this._applyStep();
  };

  Stage3D.prototype.setStep = function (step) {
    this.step = step || { focus: [], reveal: [] };
    this._applyStep();
  };

  Stage3D.prototype._applyStep = function () {
    var step = this.step || { focus: [] };
    var focus = step.focus || [];
    this.focus = new Set(focus);
    var self = this;

    this.nodes.forEach(function (n) {
      var id = n.spec.id;
      var visible = !n.spec.hidden || self.revealed.has(id) || focus.indexOf(id) >= 0;
      if (n.spec.hidden && !visible) {
        n.group.visible = false;
      } else {
        if (!n.group.visible) {
          n.appear = 0.001;
          n.group.visible = true;
        }
        n.group.visible = true;
      }
      var inFocus = focus.length === 0 || focus.indexOf(id) >= 0;
      n.dimT = inFocus ? 1 : 0.42;
      n.scaleT = inFocus && focus.length ? 1.03 : 1;
      n.ringOn = !!(inFocus && focus.length);
      n.ring.material.opacity = n.ringOn ? 0.7 : 0;
    });

    this.links.forEach(function (l) {
      var vis = l.a.group.visible && l.b.group.visible;
      l.mesh.visible = vis;
      var active =
        vis &&
        (focus.length === 0 ||
          focus.indexOf(l.spec.from) >= 0 ||
          focus.indexOf(l.spec.to) >= 0);
      l.active = active;
      l.mat.opacity = active ? 0.95 : 0.35;
      l.packets.forEach(function (p) {
        p.visible = active;
      });
    });

    Object.keys(this.hotspots).forEach(function (id) {
      var el = self.hotspots[id];
      var want = (step.reveal || []).indexOf(id) >= 0 && !self.revealed.has(id);
      el.hidden = !want;
    });

    if (this.selected) {
      var sel = this.nodeById[this.selected];
      if (!sel || !sel.group.visible) this.select(null);
    }
  };

  Stage3D.prototype.resetView = function () {
    this.thetaT = Math.PI * 0.25;
    this.phiT = 0.92;
    this.zoomT = 1;
  };

  Stage3D.prototype.rotate = function (dir) {
    this.thetaT += dir * 0.35;
  };

  Stage3D.prototype.zoomBy = function (f) {
    this.zoomT = Math.max(0.55, Math.min(2.6, this.zoomT * f));
  };

  Stage3D.prototype.refreshTheme = function () {
    var self = this;
    this.nodes.forEach(function (n) {
      var tile = cssVar(TILE_VARS[n.spec.color] || "--green-tile");
      n.tile = tile;
      n.mats[0].color = shade(tile, -0.05);
      if (n.mats[1].map) n.mats[1].map.dispose();
      n.mats[1].map = self._makeTexture(n.spec);
      n.mats[1].needsUpdate = true;
      n.ring.material.color = cssVar(ACCENT_VARS[n.spec.color] || "--green-3");
      n.edges.material.color = cssVar("--edge");
    });
    this.links.forEach(function (l) {
      l.mat.color = cssVar("--line-strong");
      l.packets.forEach(function (p) {
        p.material.color = cssVar("--rust");
        p.material.emissive = cssVar("--rust");
      });
    });
  };

  Stage3D.prototype._resize = function () {
    var w = this.container.clientWidth || 1;
    var h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    var aspect = w / h;
    var view = this.viewSize;
    this.camera.left = (-view * aspect) / 2;
    this.camera.right = (view * aspect) / 2;
    this.camera.top = view / 2;
    this.camera.bottom = -view / 2;
    this.camera.updateProjectionMatrix();
    this.w = w;
    this.h = h;
  };

  Stage3D.prototype._project = function (x, y, z) {
    this._tmpV.set(x, y, z).project(this.camera);
    return {
      x: (this._tmpV.x * 0.5 + 0.5) * this.w,
      y: (-this._tmpV.y * 0.5 + 0.5) * this.h
    };
  };

  Stage3D.prototype._loop = function () {
    var self = this;
    var t = 0;
    function frame() {
      self._raf = requestAnimationFrame(frame);
      var dt = Math.min(self._clock.getDelta(), 0.05);
      t += dt;

      self.theta += (self.thetaT - self.theta) * 0.12;
      if (self.opts.idleSpin) self.thetaT += dt * 0.1;
      self.phi += (self.phiT - self.phi) * 0.12;
      self.zoom += (self.zoomT - self.zoom) * 0.14;
      self.camera.zoom = self.zoom;
      self.camera.updateProjectionMatrix();

      var sp = Math.sin(self.phi),
        cp = Math.cos(self.phi);
      self.camera.position.set(
        self.radius * sp * Math.sin(self.theta),
        self.radius * cp + 0.4,
        self.radius * sp * Math.cos(self.theta)
      );
      self.camera.lookAt(0, 0.35, 0);

      self.nodes.forEach(function (n) {
        n.lift += (n.liftT - n.lift) * 0.18;
        n.scale += (n.scaleT - n.scale) * 0.16;
        n.dim += (n.dimT - n.dim) * 0.14;
        if (n.appear < 1) {
          n.appear = Math.min(1, n.appear + dt * 3.2);
        }
        var e = 1 - Math.pow(1 - n.appear, 3);
        var s = n.scale * (0.35 + 0.65 * e);
        n.group.scale.setScalar(s);
        n.group.position.y = n.lift;
        for (var i = 0; i < n.mats.length; i++) {
          n.mats[i].transparent = n.dim < 0.99;
          n.mats[i].opacity = n.dim;
        }
        n.edges.material.opacity = 0.32 * n.dim + (n === self.hovered ? 0.5 : 0);
        if (n.ringOn) {
          n.ring.material.opacity = 0.55 + 0.3 * Math.sin(t * 2.4);
        }
      });

      self.links.forEach(function (l) {
        if (!l.active) return;
        l.packets.forEach(function (p) {
          p.userData.t = (p.userData.t + dt * 0.42) % 1;
          var k = p.userData.t;
          p.position.set(
            l.ax + (l.bx - l.ax) * k,
            0.22 + Math.sin(k * Math.PI) * 0.06,
            l.az + (l.bz - l.az) * k
          );
          p.rotation.y = t * 2;
        });
      });

      if (self.hotspots) {
        Object.keys(self.hotspots).forEach(function (id) {
          var el = self.hotspots[id];
          if (el.hidden) return;
          var n = self.nodeById[id];
          if (!n) return;
          var p = self._project(
            n.spec.x * GAP,
            H + 0.55,
            n.spec.z * GAP
          );
          el.style.left = p.x + "px";
          el.style.top = p.y + "px";
        });
      }

      self.renderer.render(self.scene, self.camera);
    }
    frame();
  };

  Stage3D.prototype.dispose = function () {
    var self = this;
    cancelAnimationFrame(self._raf);
    if (self._ro) self._ro.disconnect();
    Object.keys(self.hotspots || {}).forEach(function (k) {
      self.hotspots[k].remove();
    });
    this.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(function (m) {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  };

  window.Stage3D = Stage3D;
})();