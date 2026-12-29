// Machine-editable with tools/workshop.py journey. Stable order follows the riding journal.
const U_JOURNEY = {
  "version": 1,
  "route": {
    "landmarkSpacing": 2,
    "station": 108,
    "jitter": 5,
    "splitLength": 70,
    "fastWidth": 1.55,
    "detour": 4.15,
    "cut": 1.08,
    "shortcutGain": 3.2,
    "jumpEvery": 2,
    "jumpHeight": 1.04,
    "bank": 1,
    "viewLength": 67,
    "secretEvery": 2
  },
  "camera": {
    "default": "follow",
    "lean": 0.058,
    "speedFov": 0.074,
    "lookAhead": 12,
    "follow": {
      "height": 3.42,
      "back": 5.25,
      "fov": 0.86
    },
    "low": {
      "height": 1.56,
      "back": 3.99,
      "fov": 1.01
    },
    "first": {
      "height": 1.3,
      "back": 0,
      "fov": 1.22
    },
    "replay": {
      "seconds": 10,
      "hz": 30,
      "speed": 0.65,
      "distance": 5.9,
      "orbit": 1.28
    }
  },
  "interaction": {
    "spacing": 0.54,
    "remember": 62,
    "wetSeconds": 8,
    "coatSeconds": 24,
    "displace": 0.57,
    "shyRadius": 12,
    "grassBend": 0.79,
    "emitRate": 14,
    "contactDebris": 1
  },
  "events": {
    "first": 425,
    "interval": 1075,
    "duration": 17,
    "nightMeteors": true,
    "solarDimming": 0.74,
    "amount": 1
  },
  "render": {
    "maxSiteTriangles": 6000,
    "maxSmallTriangles": 2500,
    "footTolerance": 0.26,
    "frameTargetMs": 23,
    "slowMs": 38,
    "recoverySeconds": 5,
    "farLimit": 616,
    "impostors": true,
    "occlusion": true,
    "adaptive": true
  },
  "rewards": {
    "discoveries": 2,
    "badges": [
      {
        "name": "First light",
        "event": "places",
        "goal": 1,
        "hint": "Visit a landmark"
      },
      {
        "name": "Pathfinder",
        "event": "cuts",
        "goal": 5,
        "hint": "Take five clean shortcuts"
      },
      {
        "name": "Below the roots",
        "event": "dives",
        "goal": 3,
        "hint": "Land after three drops"
      },
      {
        "name": "Chasing skies",
        "event": "skies",
        "goal": 4,
        "hint": "Witness four rare events"
      },
      {
        "name": "Long flight",
        "event": "leaps",
        "goal": 12,
        "hint": "Launch from twelve ridges"
      },
      {
        "name": "Cartographer",
        "event": "places",
        "goal": 51,
        "hint": "Visit all 51 landmarks"
      }
    ]
  },
  "regions": [
    {
      "name": "Redwood Trails",
      "note": "Hug the smooth banks. The centre carries speed.",
      "handling": {
        "grip": 1.12,
        "drag": -0.55,
        "gravity": 1,
        "spring": 0.92,
        "bounce": 0.16,
        "current": 0.03
      },
      "surface": {
        "trail": "moss",
        "stain": "601f16",
        "dirt": 0.2,
        "water": 0.08,
        "scatter": 0.54,
        "life": 0.48
      },
      "course": {
        "bank": 1,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "roots",
        "ridge": 2.6
      },
      "sky": "eclipse",
      "enamel": {
        "title": "Ironbark",
        "finish": "heartwood",
        "colors": [
          "7f2417",
          "e7b765",
          "342420"
        ]
      },
      "sites": [
        {
          "title": "The Lantern Log",
          "form": 0,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -9.8,
              "z": -6.8,
              "size": 2.52,
              "turn": 0.41
            }
          ]
        },
        {
          "title": "Phoenix Stump",
          "form": 0,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": 10.4,
              "z": -5.4,
              "size": 2.18,
              "turn": 2.77
            },
            {
              "kind": "frond",
              "x": 9.72,
              "z": -6.29,
              "size": 1.37,
              "turn": 3.69
            },
            {
              "kind": "frond",
              "x": 11.13,
              "z": -4.07,
              "size": 1.7,
              "turn": 1.35
            }
          ]
        },
        {
          "title": "The Sky Cradle",
          "form": 0,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -9.5,
              "z": -8.8,
              "size": 2.3,
              "turn": 0.57
            },
            {
              "kind": "frond",
              "x": -8.82,
              "z": -9.74,
              "size": 1.45,
              "turn": 1.49
            },
            {
              "kind": "frond",
              "x": -10.17,
              "z": -7.4,
              "size": 1.79,
              "turn": -0.85
            }
          ]
        }
      ]
    },
    {
      "name": "Fern Basin",
      "note": "Damp slopes grip the ball. Springs soften landings.",
      "handling": {
        "grip": 1.16,
        "drag": 0.85,
        "gravity": 1.02,
        "spring": 0.86,
        "bounce": 0.08,
        "current": 0.11
      },
      "surface": {
        "trail": "grass",
        "stain": "487039",
        "dirt": 0.45,
        "water": 0.62,
        "scatter": 0.67,
        "life": 0.95
      },
      "course": {
        "bank": 0.94,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "fern",
        "ridge": 1.35
      },
      "sky": "bloom",
      "enamel": {
        "title": "Malachite",
        "finish": "vein",
        "colors": [
          "095b48",
          "91d476",
          "fce789"
        ]
      },
      "sites": [
        {
          "title": "Ribbon Falls",
          "form": 1,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": 9.8,
              "z": -6.7,
              "size": 2.7,
              "turn": 3.54
            },
            {
              "kind": "frond",
              "x": 9.12,
              "z": -7.81,
              "size": 1.92,
              "turn": 4.46
            },
            {
              "kind": "frond",
              "x": 10.49,
              "z": -5.05,
              "size": 2.11,
              "turn": 2.12
            }
          ]
        },
        {
          "title": "Shepherd’s Crooks",
          "form": 1,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -10.6,
              "z": -7.7,
              "size": 3.11,
              "turn": 0.75
            },
            {
              "kind": "frond",
              "x": -9.92,
              "z": -8.98,
              "size": 1.96,
              "turn": 1.67
            },
            {
              "kind": "frond",
              "x": -11.34,
              "z": -5.8,
              "size": 2.43,
              "turn": -0.67
            }
          ]
        },
        {
          "title": "The Hanging Garden",
          "form": 1,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -9.8,
              "z": -5.7,
              "size": 2.72,
              "turn": -0.4
            },
            {
              "kind": "frond",
              "x": -9.12,
              "z": -6.82,
              "size": 1.71,
              "turn": 0.52
            },
            {
              "kind": "frond",
              "x": -10.49,
              "z": -4.04,
              "size": 2.12,
              "turn": -1.82
            }
          ]
        }
      ]
    },
    {
      "name": "Birch Run",
      "note": "Paper bark slides easily under hard turns.",
      "handling": {
        "grip": 0.89,
        "drag": -0.35,
        "gravity": 0.96,
        "spring": 1.03,
        "bounce": 0.22,
        "current": 0.02
      },
      "surface": {
        "trail": "leaves",
        "stain": "a28644",
        "dirt": 0.22,
        "water": 0.12,
        "scatter": 0.87,
        "life": 0.61
      },
      "course": {
        "bank": 1.1,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "wood",
        "ridge": 1.98
      },
      "sky": "moths",
      "enamel": {
        "title": "Bark porcelain",
        "finish": "vein",
        "colors": [
          "f1ead4",
          "363e3b",
          "d4a04a"
        ]
      },
      "sites": [
        {
          "title": "Swan’s Reach",
          "form": 2,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -10.9,
              "z": -9.6,
              "size": 1.92,
              "turn": 0.75
            },
            {
              "kind": "frond",
              "x": -10.22,
              "z": -10.39,
              "size": 1.36,
              "turn": 1.67
            }
          ]
        },
        {
          "title": "The Moth Garden",
          "form": 2,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": 9.3,
              "z": -5.7,
              "size": 1.36,
              "turn": -2.61
            },
            {
              "kind": "frond",
              "x": 8.62,
              "z": -6.26,
              "size": 0.86,
              "turn": -1.69
            }
          ]
        },
        {
          "title": "Paper Cascade",
          "form": 2,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": 10.6,
              "z": -8.1,
              "size": 1.44,
              "turn": 2.73
            },
            {
              "kind": "frond",
              "x": 9.92,
              "z": -8.69,
              "size": 0.91,
              "turn": 3.65
            }
          ]
        }
      ]
    },
    {
      "name": "Granite Shelf",
      "note": "Hard stone returns a sharp second bounce.",
      "handling": {
        "grip": 1.03,
        "drag": -0.83,
        "gravity": 1.08,
        "spring": 1.13,
        "bounce": 0.53,
        "current": 0.01
      },
      "surface": {
        "trail": "stone",
        "stain": "938c79",
        "dirt": 0.21,
        "water": 0.03,
        "scatter": 0.41,
        "life": 0.42
      },
      "course": {
        "bank": 1.06,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "granite",
        "ridge": 3.8
      },
      "sky": "meteor",
      "enamel": {
        "title": "Labradorite",
        "finish": "agate",
        "colors": [
          "2a3644",
          "63c5c6",
          "bbbdff"
        ]
      },
      "sites": [
        {
          "title": "The Split Geode",
          "form": 3,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": 9.36,
              "z": -7.2,
              "size": 1.68,
              "turn": -2.33
            },
            {
              "kind": "talus",
              "x": 8.68,
              "z": -9.18,
              "size": 1.19,
              "turn": 0.07
            }
          ]
        },
        {
          "title": "Balancing Pines",
          "form": 3,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": -10.2,
              "z": -4.5,
              "size": 2.42,
              "turn": 0.09
            },
            {
              "kind": "talus",
              "x": -9.52,
              "z": -7.36,
              "size": 1.52,
              "turn": 2.49
            }
          ]
        },
        {
          "title": "Quartz Cableway",
          "form": 3,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": 10.4,
              "z": -8.7,
              "size": 2.35,
              "turn": 0.49
            },
            {
              "kind": "talus",
              "x": 9.72,
              "z": -11.47,
              "size": 1.48,
              "turn": 2.89
            }
          ]
        }
      ]
    },
    {
      "name": "Maple Vale",
      "note": "Leaf drifts slow the ball and loosen its grip.",
      "handling": {
        "grip": 0.93,
        "drag": 0.35,
        "gravity": 1,
        "spring": 0.95,
        "bounce": 0.19,
        "current": 0.02
      },
      "surface": {
        "trail": "leaves",
        "stain": "d9773e",
        "dirt": 0.36,
        "water": 0.19,
        "scatter": 1,
        "life": 0.88
      },
      "course": {
        "bank": 1.12,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "wood",
        "ridge": 1.98
      },
      "sky": "bloom",
      "enamel": {
        "title": "Amber",
        "finish": "heartwood",
        "colors": [
          "ab301d",
          "ffc15d",
          "522217"
        ]
      },
      "sites": [
        {
          "title": "Autumn Crown",
          "form": 4,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": 10.7,
              "z": -8.9,
              "size": 1.88,
              "turn": 2.65
            },
            {
              "kind": "frond",
              "x": 10.02,
              "z": -9.67,
              "size": 1.33,
              "turn": 3.57
            },
            {
              "kind": "frond",
              "x": 11.45,
              "z": -7.75,
              "size": 1.47,
              "turn": 1.23
            }
          ]
        },
        {
          "title": "Samara Cascade",
          "form": 4,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -9.7,
              "z": -5.1,
              "size": 1.56,
              "turn": 1.23
            },
            {
              "kind": "frond",
              "x": -9.02,
              "z": -5.74,
              "size": 0.98,
              "turn": 2.15
            },
            {
              "kind": "frond",
              "x": -10.38,
              "z": -4.15,
              "size": 1.22,
              "turn": -0.19
            }
          ]
        },
        {
          "title": "The Fox Cairn",
          "form": 4,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -9.69,
              "z": -5.44,
              "size": 1.72,
              "turn": 0.35
            },
            {
              "kind": "frond",
              "x": -9.01,
              "z": -6.15,
              "size": 1.08,
              "turn": 1.27
            },
            {
              "kind": "frond",
              "x": -10.37,
              "z": -4.39,
              "size": 1.34,
              "turn": -1.07
            }
          ]
        }
      ]
    },
    {
      "name": "Alder Marsh",
      "note": "Stay high of the water. Peat holds the ball back.",
      "handling": {
        "grip": 1.27,
        "drag": 2.32,
        "gravity": 1.08,
        "spring": 0.76,
        "bounce": 0.045,
        "current": 0.3
      },
      "surface": {
        "trail": "mud",
        "stain": "60503b",
        "dirt": 0.97,
        "water": 0.78,
        "scatter": 0.85,
        "life": 1.14
      },
      "course": {
        "bank": 0.91,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "roots",
        "ridge": 1.45
      },
      "sky": "mist",
      "enamel": {
        "title": "Marsh jade",
        "finish": "vein",
        "colors": [
          "214937",
          "b3c276",
          "ffb2ab"
        ]
      },
      "sites": [
        {
          "title": "Willow Veil",
          "form": 5,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": -9.1,
              "z": -3.83,
              "size": 1.75,
              "turn": 1.38
            },
            {
              "kind": "rush",
              "x": -8.42,
              "z": -5.89,
              "size": 1.24,
              "turn": 3.78
            },
            {
              "kind": "rush",
              "x": -9.74,
              "z": -2.76,
              "size": 1.36,
              "turn": -0.04
            }
          ]
        },
        {
          "title": "Lily Lanterns",
          "form": 5,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": 9.34,
              "z": -5.42,
              "size": 2.27,
              "turn": 0.85
            },
            {
              "kind": "rush",
              "x": 8.66,
              "z": -8.1,
              "size": 1.43,
              "turn": 3.25
            },
            {
              "kind": "rush",
              "x": 9.99,
              "z": -4.04,
              "size": 1.77,
              "turn": -0.57
            }
          ]
        },
        {
          "title": "Split Alder",
          "form": 5,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": 9.82,
              "z": -6.87,
              "size": 1.96,
              "turn": 0.97
            },
            {
              "kind": "rush",
              "x": 9.14,
              "z": -9.18,
              "size": 1.23,
              "turn": 3.37
            },
            {
              "kind": "rush",
              "x": 10.51,
              "z": -5.67,
              "size": 1.53,
              "turn": -0.45
            }
          ]
        }
      ]
    },
    {
      "name": "Ochre Gorge",
      "note": "Loose shale slides outwards on bends.",
      "handling": {
        "grip": 0.83,
        "drag": 0.45,
        "gravity": 1.06,
        "spring": 1.04,
        "bounce": 0.36,
        "current": 0.07
      },
      "surface": {
        "trail": "dust",
        "stain": "c6713e",
        "dirt": 0.63,
        "water": 0.03,
        "scatter": 0.6,
        "life": 0.51
      },
      "course": {
        "bank": 1.16,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "sandstone",
        "ridge": 3.32
      },
      "sky": "eclipse",
      "enamel": {
        "title": "Jasper",
        "finish": "agate",
        "colors": [
          "9a3e23",
          "f9ce78",
          "527683"
        ]
      },
      "sites": [
        {
          "title": "Sun’s Eye",
          "form": 6,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": -11.45,
              "z": -8.2,
              "size": 2.68,
              "turn": 0.37
            },
            {
              "kind": "rosette",
              "x": -10.77,
              "z": -11.36,
              "size": 1.9,
              "turn": 2.77
            }
          ]
        },
        {
          "title": "Tumbled Crown",
          "form": 6,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": 10.11,
              "z": -7.32,
              "size": 2.81,
              "turn": 0.16
            },
            {
              "kind": "rosette",
              "x": 9.43,
              "z": -10.64,
              "size": 1.77,
              "turn": 2.56
            }
          ]
        },
        {
          "title": "Hanging Juniper",
          "form": 6,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rosette",
              "x": 9.14,
              "z": -4.05,
              "size": 1.61,
              "turn": 0.94
            },
            {
              "kind": "rosette",
              "x": 8.46,
              "z": -5.95,
              "size": 1.01,
              "turn": 3.34
            },
            {
              "kind": "rosette",
              "x": 9.78,
              "z": -3.07,
              "size": 1.26,
              "turn": -0.48
            }
          ]
        }
      ]
    },
    {
      "name": "Snowline",
      "note": "Turn early. Smooth ice carries sideways momentum.",
      "handling": {
        "grip": 0.39,
        "drag": -1.05,
        "gravity": 0.99,
        "spring": 0.97,
        "bounce": 0.3,
        "current": 0.04
      },
      "surface": {
        "trail": "snow",
        "stain": "b3d5eb",
        "dirt": 0.37,
        "water": 0.09,
        "scatter": 0.69,
        "life": 0.52
      },
      "course": {
        "bank": 0.88,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "ice",
        "ridge": 2.77
      },
      "sky": "aurora",
      "enamel": {
        "title": "Glacier glass",
        "finish": "frost",
        "colors": [
          "99dafa",
          "f5faff",
          "38639a"
        ]
      },
      "sites": [
        {
          "title": "Stillwater Falls",
          "form": 7,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": 11.3,
              "z": -8.15,
              "size": 2.95,
              "turn": 2.44
            },
            {
              "kind": "spar",
              "x": 10.62,
              "z": -11.63,
              "size": 2.09,
              "turn": 4.84
            }
          ]
        },
        {
          "title": "The White Breaker",
          "form": 7,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": -10.7,
              "z": -5.6,
              "size": 3.08,
              "turn": 0.67
            },
            {
              "kind": "spar",
              "x": -10.02,
              "z": -9.23,
              "size": 1.94,
              "turn": 3.07
            }
          ]
        },
        {
          "title": "Frostwatch Observatory",
          "form": 7,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": 10.4,
              "z": -9.1,
              "size": 1.95,
              "turn": 0.36
            },
            {
              "kind": "spar",
              "x": 9.72,
              "z": -11.4,
              "size": 1.23,
              "turn": 2.76
            }
          ]
        }
      ]
    },
    {
      "name": "Bamboo Hollow",
      "note": "Cane seams give a quick, springy lift.",
      "handling": {
        "grip": 1.09,
        "drag": -0.42,
        "gravity": 0.96,
        "spring": 1.1,
        "bounce": 0.29,
        "current": 0.03
      },
      "surface": {
        "trail": "grass",
        "stain": "7a983d",
        "dirt": 0.23,
        "water": 0.22,
        "scatter": 0.81,
        "life": 1.08
      },
      "course": {
        "bank": 1.24,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "bamboo",
        "ridge": 1.08
      },
      "sky": "moths",
      "enamel": {
        "title": "Celadon",
        "finish": "vein",
        "colors": [
          "b6e0a9",
          "366645",
          "f7df7d"
        ]
      },
      "sites": [
        {
          "title": "The Lost Aqueduct",
          "form": 8,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": 10.22,
              "z": -7.81,
              "size": 2.21,
              "turn": 3.74
            },
            {
              "kind": "frond",
              "x": 9.54,
              "z": -8.72,
              "size": 1.57,
              "turn": 4.66
            },
            {
              "kind": "frond",
              "x": 10.94,
              "z": -6.46,
              "size": 1.72,
              "turn": 2.32
            }
          ]
        },
        {
          "title": "Wind Chimes",
          "form": 8,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -9.65,
              "z": -4.14,
              "size": 1.94,
              "turn": 0.76
            },
            {
              "kind": "frond",
              "x": -8.97,
              "z": -4.94,
              "size": 1.22,
              "turn": 1.68
            },
            {
              "kind": "frond",
              "x": -10.33,
              "z": -2.96,
              "size": 1.51,
              "turn": -0.66
            }
          ]
        },
        {
          "title": "Bell Pavilion",
          "form": 8,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "frond",
              "x": -10.73,
              "z": -7.55,
              "size": 2.51,
              "turn": 0.57
            },
            {
              "kind": "frond",
              "x": -10.05,
              "z": -8.58,
              "size": 1.58,
              "turn": 1.49
            },
            {
              "kind": "frond",
              "x": -11.48,
              "z": -6.02,
              "size": 1.96,
              "turn": -0.85
            }
          ]
        }
      ]
    },
    {
      "name": "Heather Coast",
      "note": "Sea spray reduces grip and gusts nudge the ball.",
      "handling": {
        "grip": 0.83,
        "drag": 0.31,
        "gravity": 1,
        "spring": 0.96,
        "bounce": 0.2,
        "current": 0.48
      },
      "surface": {
        "trail": "spray",
        "stain": "b4beb5",
        "dirt": 0.21,
        "water": 0.61,
        "scatter": 0.8,
        "life": 0.69
      },
      "course": {
        "bank": 0.97,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "slate",
        "ridge": 2.3
      },
      "sky": "mist",
      "enamel": {
        "title": "Sea lace",
        "finish": "foam",
        "colors": [
          "1f7281",
          "fceeeb",
          "c79ae7"
        ]
      },
      "sites": [
        {
          "title": "The Needle’s Eye",
          "form": 9,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": -10.22,
              "z": -8.34,
              "size": 2.28,
              "turn": 0.65
            },
            {
              "kind": "rush",
              "x": -9.54,
              "z": -11.03,
              "size": 1.62,
              "turn": 3.05
            }
          ]
        },
        {
          "title": "Pale Sail",
          "form": 9,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": -9.79,
              "z": -4.76,
              "size": 1.88,
              "turn": -1.23
            },
            {
              "kind": "rush",
              "x": -9.11,
              "z": -6.98,
              "size": 1.18,
              "turn": 1.17
            }
          ]
        },
        {
          "title": "Thorn Crown",
          "form": 9,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": -9.91,
              "z": -8.7,
              "size": 1.35,
              "turn": 0.72
            },
            {
              "kind": "rush",
              "x": -9.23,
              "z": -10.29,
              "size": 0.85,
              "turn": 3.12
            },
            {
              "kind": "rush",
              "x": -10.6,
              "z": -7.88,
              "size": 1.05,
              "turn": -0.7
            }
          ]
        }
      ]
    },
    {
      "name": "Silvercanopy",
      "note": "Spongy caps carry the ball higher and further.",
      "handling": {
        "grip": 0.96,
        "drag": 0.29,
        "gravity": 0.86,
        "spring": 1.08,
        "bounce": 0.3,
        "current": 0.04
      },
      "surface": {
        "trail": "spores",
        "stain": "b884d6",
        "dirt": 0.42,
        "water": 0.18,
        "scatter": 0.72,
        "life": 1.07
      },
      "course": {
        "bank": 1.13,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "spores",
        "ridge": 1.91
      },
      "sky": "moths",
      "enamel": {
        "title": "Moon opal",
        "finish": "frost",
        "colors": [
          "533c89",
          "c6ebff",
          "fe98d3"
        ]
      },
      "sites": [
        {
          "title": "Moonlit Gills",
          "form": 10,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "cap",
              "x": -9.46,
              "z": -5.13,
              "size": 1.54,
              "turn": 0.56
            },
            {
              "kind": "cap",
              "x": -8.78,
              "z": -6.95,
              "size": 1.09,
              "turn": 2.96
            },
            {
              "kind": "cap",
              "x": -10.12,
              "z": -4.19,
              "size": 1.2,
              "turn": -0.86
            }
          ]
        },
        {
          "title": "Starwell Garden",
          "form": 10,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "cap",
              "x": 10.32,
              "z": -8.23,
              "size": 1.84,
              "turn": 0.77
            },
            {
              "kind": "cap",
              "x": 9.64,
              "z": -10.4,
              "size": 1.16,
              "turn": 3.17
            },
            {
              "kind": "cap",
              "x": 11.04,
              "z": -7.11,
              "size": 1.44,
              "turn": -0.65
            }
          ]
        },
        {
          "title": "The Silken Loom",
          "form": 10,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "cap",
              "x": -9.18,
              "z": -8.65,
              "size": 2.03,
              "turn": -0.33
            },
            {
              "kind": "cap",
              "x": -8.5,
              "z": -11.05,
              "size": 1.28,
              "turn": 2.07
            },
            {
              "kind": "cap",
              "x": -9.82,
              "z": -7.41,
              "size": 1.58,
              "turn": -1.75
            }
          ]
        }
      ]
    },
    {
      "name": "Estuary Tangle",
      "note": "The ebb tugs sideways. Choose drier roots.",
      "handling": {
        "grip": 1.18,
        "drag": 1.83,
        "gravity": 1.03,
        "spring": 0.84,
        "bounce": 0.12,
        "current": 0.62
      },
      "surface": {
        "trail": "mud",
        "stain": "654936",
        "dirt": 0.92,
        "water": 0.88,
        "scatter": 0.79,
        "life": 0.91
      },
      "course": {
        "bank": 0.93,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "roots",
        "ridge": 2.05
      },
      "sky": "mist",
      "enamel": {
        "title": "Mangrove",
        "finish": "heartwood",
        "colors": [
          "305851",
          "e3af5b",
          "a8dddf"
        ]
      },
      "sites": [
        {
          "title": "Tidewalker",
          "form": 11,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": -9.23,
              "z": -4.12,
              "size": 1.78,
              "turn": -1.61
            },
            {
              "kind": "rush",
              "x": -8.55,
              "z": -6.22,
              "size": 1.26,
              "turn": 0.79
            },
            {
              "kind": "rush",
              "x": -9.88,
              "z": -3.03,
              "size": 1.39,
              "turn": -3.03
            }
          ]
        },
        {
          "title": "Heron Roost",
          "form": 11,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": 10.57,
              "z": -8.38,
              "size": 1.82,
              "turn": 0.38
            },
            {
              "kind": "rush",
              "x": 9.89,
              "z": -10.53,
              "size": 1.15,
              "turn": 2.78
            },
            {
              "kind": "rush",
              "x": 11.31,
              "z": -7.27,
              "size": 1.42,
              "turn": -1.04
            }
          ]
        },
        {
          "title": "Tangle Crossing",
          "form": 11,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": -10.12,
              "z": -6.49,
              "size": 1.53,
              "turn": 0.61
            },
            {
              "kind": "rush",
              "x": -9.44,
              "z": -8.3,
              "size": 0.96,
              "turn": 3.01
            },
            {
              "kind": "rush",
              "x": -10.83,
              "z": -5.56,
              "size": 1.19,
              "turn": -0.81
            }
          ]
        }
      ]
    },
    {
      "name": "Basalt Breakers",
      "note": "Basalt kicks up hard. Breakers pull seaward.",
      "handling": {
        "grip": 0.96,
        "drag": -0.41,
        "gravity": 1.11,
        "spring": 1.12,
        "bounce": 0.45,
        "current": 0.52
      },
      "surface": {
        "trail": "spray",
        "stain": "555552",
        "dirt": 0.29,
        "water": 0.74,
        "scatter": 0.92,
        "life": 0.44
      },
      "course": {
        "bank": 1.17,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "basalt",
        "ridge": 3.56
      },
      "sky": "meteor",
      "enamel": {
        "title": "Obsidian",
        "finish": "agate",
        "colors": [
          "242a37",
          "5adac7",
          "d7c4a4"
        ]
      },
      "sites": [
        {
          "title": "Surge Fan",
          "form": 12,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "basalt",
              "x": -10.48,
              "z": -9.44,
              "size": 3.15,
              "turn": -1.12
            },
            {
              "kind": "basalt",
              "x": -9.8,
              "z": -13.16,
              "size": 2.24,
              "turn": 1.28
            }
          ]
        },
        {
          "title": "The Black Curl",
          "form": 12,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "basalt",
              "x": -11.75,
              "z": -6.62,
              "size": 2.95,
              "turn": 0.12
            },
            {
              "kind": "basalt",
              "x": -11.07,
              "z": -10.1,
              "size": 1.86,
              "turn": 2.52
            }
          ]
        },
        {
          "title": "The Cauldron",
          "form": 12,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "basalt",
              "x": -11.87,
              "z": -8.5,
              "size": 2.4,
              "turn": -0.78
            },
            {
              "kind": "basalt",
              "x": -11.19,
              "z": -11.33,
              "size": 1.51,
              "turn": 1.62
            }
          ]
        }
      ]
    },
    {
      "name": "Underwater",
      "note": "Water slows the roll. Buoyancy lengthens each arc.",
      "handling": {
        "grip": 0.66,
        "drag": 2.51,
        "gravity": 0.59,
        "spring": 0.82,
        "bounce": 0.055,
        "current": 0.57
      },
      "surface": {
        "trail": "silt",
        "stain": "329795",
        "dirt": 0.45,
        "water": 1,
        "scatter": 1.18,
        "life": 1.14
      },
      "course": {
        "bank": 0.84,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "reef",
        "ridge": 2
      },
      "sky": "plankton",
      "enamel": {
        "title": "Abalone",
        "finish": "foam",
        "colors": [
          "085779",
          "ff9369",
          "b4f9e3"
        ]
      },
      "sites": [
        {
          "title": "The Sunken Brig",
          "form": 13,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "sponge",
              "x": -10.72,
              "z": -9.13,
              "size": 1.58,
              "turn": 0.85
            },
            {
              "kind": "sponge",
              "x": -10.04,
              "z": -10.99,
              "size": 1.12,
              "turn": 3.25
            },
            {
              "kind": "sponge",
              "x": -11.47,
              "z": -8.17,
              "size": 1.23,
              "turn": -0.57
            }
          ]
        },
        {
          "title": "Cathedral Reef",
          "form": 13,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "sponge",
              "x": 10.13,
              "z": -6.7,
              "size": 2.46,
              "turn": 1.82
            },
            {
              "kind": "sponge",
              "x": 9.45,
              "z": -9.6,
              "size": 1.55,
              "turn": 4.22
            }
          ]
        },
        {
          "title": "The Leviathan",
          "form": 13,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "sponge",
              "x": -9.35,
              "z": -8.16,
              "size": 1.83,
              "turn": -0.65
            },
            {
              "kind": "sponge",
              "x": -8.67,
              "z": -10.32,
              "size": 1.15,
              "turn": 1.75
            },
            {
              "kind": "sponge",
              "x": -10.0,
              "z": -7.04,
              "size": 1.43,
              "turn": -2.07
            }
          ]
        }
      ]
    },
    {
      "name": "Erg Dunes",
      "note": "Soft sand saps speed. Drift with the wind.",
      "handling": {
        "grip": 0.65,
        "drag": 1.91,
        "gravity": 1.04,
        "spring": 0.83,
        "bounce": 0.07,
        "current": 0.39
      },
      "surface": {
        "trail": "sand",
        "stain": "dc9958",
        "dirt": 0.91,
        "water": 0,
        "scatter": 0.7,
        "life": 0.41
      },
      "course": {
        "bank": 1.05,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "sandstone",
        "ridge": 1.34
      },
      "sky": "meteor",
      "enamel": {
        "title": "Sandstone",
        "finish": "agate",
        "colors": [
          "c46b39",
          "fce1a1",
          "5d3640"
        ]
      },
      "sites": [
        {
          "title": "Leviathan’s Rest",
          "form": 14,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rosette",
              "x": -9.55,
              "z": -4.28,
              "size": 1.64,
              "turn": 0.52
            },
            {
              "kind": "rosette",
              "x": -8.87,
              "z": -6.22,
              "size": 1.16,
              "turn": 2.92
            },
            {
              "kind": "rosette",
              "x": -10.22,
              "z": -3.28,
              "size": 1.28,
              "turn": -0.9
            }
          ]
        },
        {
          "title": "Windsails",
          "form": 14,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rosette",
              "x": 10.36,
              "z": -6.22,
              "size": 1.31,
              "turn": -0.85
            },
            {
              "kind": "rosette",
              "x": 9.68,
              "z": -7.77,
              "size": 0.83,
              "turn": 1.55
            },
            {
              "kind": "rosette",
              "x": 11.09,
              "z": -5.42,
              "size": 1.02,
              "turn": -2.27
            }
          ]
        },
        {
          "title": "Hidden Oasis",
          "form": 14,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "rush",
              "x": -10.2,
              "z": -7.65,
              "size": 1.85,
              "turn": 0.56
            },
            {
              "kind": "rush",
              "x": -9.52,
              "z": -9.83,
              "size": 1.17,
              "turn": 2.96
            },
            {
              "kind": "rush",
              "x": -10.91,
              "z": -6.52,
              "size": 1.44,
              "turn": -0.86
            }
          ]
        }
      ]
    },
    {
      "name": "Painted Badlands",
      "note": "Packed clay is fast. Loose edges slip away.",
      "handling": {
        "grip": 0.95,
        "drag": 0.24,
        "gravity": 1.03,
        "spring": 1.02,
        "bounce": 0.26,
        "current": 0.18
      },
      "surface": {
        "trail": "dust",
        "stain": "b45533",
        "dirt": 0.77,
        "water": 0.07,
        "scatter": 0.61,
        "life": 0.53
      },
      "course": {
        "bank": 1.07,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "sandstone",
        "ridge": 4.14
      },
      "sky": "eclipse",
      "enamel": {
        "title": "Painted clay",
        "finish": "agate",
        "colors": [
          "b34e2c",
          "f3c594",
          "65334f"
        ]
      },
      "sites": [
        {
          "title": "The Narrows",
          "form": 15,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": 9.89,
              "z": -8.14,
              "size": 2.35,
              "turn": 1.87
            },
            {
              "kind": "rosette",
              "x": 9.21,
              "z": -10.91,
              "size": 1.67,
              "turn": 4.27
            }
          ]
        },
        {
          "title": "Hoodoo Court",
          "form": 15,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": -10.87,
              "z": -7.19,
              "size": 2.76,
              "turn": -0.91
            },
            {
              "kind": "rosette",
              "x": -10.19,
              "z": -10.45,
              "size": 1.74,
              "turn": 1.49
            }
          ]
        },
        {
          "title": "Painted Wave",
          "form": 15,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "talus",
              "x": 10.16,
              "z": -5.74,
              "size": 2.94,
              "turn": -1.3
            },
            {
              "kind": "rosette",
              "x": 9.48,
              "z": -9.21,
              "size": 1.85,
              "turn": 1.1
            }
          ]
        }
      ]
    },
    {
      "name": "Salt Playa",
      "note": "The crust rolls fast. Brine slides through turns.",
      "handling": {
        "grip": 0.74,
        "drag": -0.69,
        "gravity": 1.02,
        "spring": 1.05,
        "bounce": 0.32,
        "current": 0.28
      },
      "surface": {
        "trail": "brine",
        "stain": "dfdbc2",
        "dirt": 0.54,
        "water": 0.46,
        "scatter": 0.74,
        "life": 0.35
      },
      "course": {
        "bank": 1.08,
        "split": 1,
        "launch": 1,
        "frequency": 1,
        "gallery": "salt",
        "ridge": 1.75
      },
      "sky": "aurora",
      "enamel": {
        "title": "Halite",
        "finish": "frost",
        "colors": [
          "f4dfc9",
          "69c5c9",
          "c26d6b"
        ]
      },
      "sites": [
        {
          "title": "Salt Rose",
          "form": 16,
          "variant": 0,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": -10.35,
              "z": -7.48,
              "size": 1.25,
              "turn": 1.13
            },
            {
              "kind": "spar",
              "x": -9.67,
              "z": -8.96,
              "size": 0.89,
              "turn": 3.53
            }
          ]
        },
        {
          "title": "Brine Chimneys",
          "form": 16,
          "variant": 1,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": 9.48,
              "z": -7.42,
              "size": 2.42,
              "turn": 0.51
            },
            {
              "kind": "spar",
              "x": 8.8,
              "z": -10.28,
              "size": 1.52,
              "turn": 2.91
            }
          ]
        },
        {
          "title": "Halite Cathedral",
          "form": 16,
          "variant": 2,
          "height": 1,
          "width": 1,
          "length": 1,
          "light": 1,
          "flip": false,
          "ornaments": [
            {
              "kind": "spar",
              "x": -10.73,
              "z": -9.21,
              "size": 2.58,
              "turn": -0.12
            },
            {
              "kind": "spar",
              "x": -10.05,
              "z": -12.25,
              "size": 1.63,
              "turn": 2.28
            }
          ]
        }
      ]
    }
  ]
};
