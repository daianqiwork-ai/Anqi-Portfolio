

var camera;
var prevImg;
var currImg;
var diffImg;
var threshold = 0.05;
var grid;

var CAM_X = 0;
var CAM_Y = 0;
var CAM_W = 1280;
var CAM_H = 720;

var motionLevel = 0;
var glitchRows = [];
var glitchRowTimer = 0;

var camBuffer;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  camera = createCapture(VIDEO, { flipped: true });
  camera.hide();

  camBuffer = createGraphics(CAM_W, CAM_H);
  camBuffer.pixelDensity(1);
  camBuffer.noStroke();

  grid = new Grid(CAM_W, CAM_H);
}

function draw() {
  background(10, 10, 18);

  // ── motion detection ──
  camera.loadPixels();
  var smallW = camera.width / 4;
  var smallH = camera.height / 4;

  currImg = createImage(smallW, smallH);
  currImg.copy(camera, 0, 0, camera.width, camera.height, 0, 0, smallW, smallH);
  currImg.filter("gray");
  currImg.filter("blur", 2);

  diffImg = createImage(smallW, smallH);

  if (typeof prevImg !== "undefined") {
    currImg.loadPixels();
    prevImg.loadPixels();
    diffImg.loadPixels();

    var motionCount = 0;
    for (var x = 0; x < currImg.width; x++) {
      for (var y = 0; y < currImg.height; y++) {
        var index = (x + y * currImg.width) * 4;
        var d = abs(currImg.pixels[index] - prevImg.pixels[index]);
        diffImg.pixels[index + 0] = d;
        diffImg.pixels[index + 1] = d;
        diffImg.pixels[index + 2] = d;
        diffImg.pixels[index + 3] = 255;
        if (d > 20) motionCount++;
      }
    }
    diffImg.updatePixels();

    var rawMotion = constrain(motionCount / (currImg.width * currImg.height * 0.05), 0, 1);
    motionLevel = lerp(motionLevel, rawMotion, 0.25);
  }

  prevImg = createImage(smallW, smallH);
  prevImg.copy(currImg, 0, 0, currImg.width, currImg.height, 0, 0, smallW, smallH);
  diffImg.filter("threshold", threshold);

  // ── update glitch rows ──
  glitchRowTimer--;
  if (glitchRowTimer <= 0 && motionLevel > 0.08) {
    glitchRowTimer = int(random(3, 10));
    glitchRows = [];
    var numBands = int(motionLevel * 14);
    for (var r = 0; r < numBands; r++) {
      glitchRows.push({
        y:      random(CAM_H),
        h:      random(2, 8) + motionLevel * 24,
        rShift: random(-1, 1) * motionLevel * 80,
        bShift: random(-1, 1) * motionLevel * 80,
        gShift: random(-1, 1) * motionLevel * 25
      });
    }
  }
  if (motionLevel < 0.05) glitchRows = [];

  //Render everything into the off-screen buffer
  camBuffer.clear();

  camBuffer.image(camera, 0, 0, CAM_W, CAM_H);

  // Chromatic distortion
  if (glitchRows.length > 0) {
    for (var i = 0; i < glitchRows.length; i++) {
      var band = glitchRows[i];
      var by   = band.y;
      var bh   = band.h;

      camBuffer.blendMode(ADD);

      // red band — horizontally
      camBuffer.fill(255, 0, 0, 55 + motionLevel * 90);
      camBuffer.rect(band.rShift, by, CAM_W, bh);

      // blue band — opposite
      camBuffer.fill(0, 60, 255, 55 + motionLevel * 90);
      camBuffer.rect(band.bShift, by, CAM_W, bh);

      // green band — subtle
      camBuffer.fill(0, 255, 60, 25 + motionLevel * 45);
      camBuffer.rect(band.gShift, by, CAM_W, bh);

      camBuffer.blendMode(BLEND);

      // scanline dropout
      if (random() < motionLevel * 0.35) {
        var v = random() < 0.5 ? 255 : 0;
        camBuffer.fill(v, v, v, 160);
        camBuffer.rect(0, by, CAM_W, max(1, bh * 0.25));
      }
    }

    // wave distortion, offset horizontal using sin
    if (motionLevel > 0.15) {
      var waveAmp   = motionLevel * 18;
      var waveFreq  = 0.04 + motionLevel * 0.06;
      var sliceH    = 4;
      var t         = frameCount * 0.08;

      // grab current buffer pixels, redraw slices offset
      camBuffer.loadPixels();
      var tmpImg = createImage(CAM_W, CAM_H);
      tmpImg.copy(camBuffer, 0, 0, CAM_W, CAM_H, 0, 0, CAM_W, CAM_H);

      for (var sy = 0; sy < CAM_H; sy += sliceH) {
        var xOff = int(sin(sy * waveFreq + t) * waveAmp);
        var nearBand = false;
        for (var b = 0; b < glitchRows.length; b++) {
          if (abs(sy - glitchRows[b].y) < 60) { nearBand = true; break; }
        }
        if (nearBand && xOff !== 0) {
          camBuffer.copy(tmpImg, 0, sy, CAM_W, sliceH, xOff, sy, CAM_W, sliceH);
        }
      }
    }
  }

  image(camBuffer, CAM_X, CAM_Y, CAM_W, CAM_H);

  image(currImg, CAM_W, 0);
  image(diffImg, CAM_W, currImg.height);

  grid.update(diffImg);
}

function mousePressed() {
  threshold = map(mouseX, 0, CAM_W, 0, 1);
  console.log("threshold:", nf(threshold, 1, 3));
}

var Grid = function (_w, _h) {
  this.noteWidth  = 14;
  this.worldWidth = _w;
  this.worldHeight = _h;
  this.numOfNotesX = int(this.worldWidth  / this.noteWidth);
  this.numOfNotesY = int(this.worldHeight / this.noteWidth);
  this.arrayLength = this.numOfNotesX * this.numOfNotesY;
  this.noteStates  = new Array(this.arrayLength).fill(0);
  this.colorArray  = [];

  // cyan → magenta → yellow
  for (var i = 0; i < this.arrayLength; i++) {
    var t = i / this.arrayLength;
    if (t < 0.5) {
      this.colorArray.push(lerpColor(color(0, 240, 255), color(220, 0, 255), t * 2));
    } else {
      this.colorArray.push(lerpColor(color(220, 0, 255), color(255, 240, 0), (t - 0.5) * 2));
    }
  }

  this.update = function (_img) {
    this.diffImg = _img;
    this.diffImg.loadPixels();

    for (var x = 0; x < this.diffImg.width; x++) {
      for (var y = 0; y < this.diffImg.height; y++) {
        var index = (x + y * this.diffImg.width) * 4;
        if (this.diffImg.pixels[index] == 255) {
          var screenX  = map(x, 0, this.diffImg.width,  0, this.worldWidth);
          var screenY  = map(y, 0, this.diffImg.height, 0, this.worldHeight);
          var nX       = int(screenX / this.noteWidth);
          var nY       = int(screenY / this.noteWidth);
          var noteIndex = nX + nY * this.numOfNotesX;
          if (noteIndex >= 0 && noteIndex < this.arrayLength) {
            this.noteStates[noteIndex] = 1;
          }
        }
      }
    }

    for (var i = 0; i < this.arrayLength; i++) {
      this.noteStates[i] -= 0.08;
      this.noteStates[i]  = constrain(this.noteStates[i], 0, 1);
    }

    this.draw();
  };

  this.draw = function () {
    push();
    noStroke();

    for (var x = 0; x < this.numOfNotesX; x++) {
      for (var y = 0; y < this.numOfNotesY; y++) {
        var posX      = this.noteWidth / 2 + x * this.noteWidth;
        var posY      = this.noteWidth / 2 + y * this.noteWidth;
        var noteIndex = x + y * this.numOfNotesX;
        var state     = this.noteStates[noteIndex];

        if (state > 0) {
          var alpha = state * 255;
          var c     = this.colorArray[noteIndex];
          var r     = red(c), g = green(c), b = blue(c);

          // jitter
          var jx = motionLevel > 0.15 ? random(-motionLevel * 6, motionLevel * 6) : 0;
          var jy = motionLevel > 0.15 ? random(-motionLevel * 3, motionLevel * 3) : 0;
          posX += jx;
          posY += jy;

          // chromatic ghost copies using ADD blend
          if (motionLevel > 0.1) {
            var cSplit = motionLevel * 14;
            blendMode(ADD);

            fill(r, 0, 0, alpha * 0.55);
            drawShape(posX + cSplit, posY, state);

            fill(0, 0, b, alpha * 0.55);
            drawShape(posX - cSplit, posY, state);

            fill(0, g, 0, alpha * 0.35);
            drawShape(posX, posY + cSplit * 0.5, state);

            blendMode(BLEND);
          }

          // main shape
          fill(r, g, b, alpha);
          drawShape(posX, posY, state);
        }
      }
    }

    pop();
  };
};

// cross/plus
function drawShape(px, py, state) {
  var sz    = 6 + state * 8;
  var thick = 2;
  rectMode(CENTER);
  rect(px, py, sz, thick);
  rect(px, py, thick, sz);
  rectMode(CORNER);
}