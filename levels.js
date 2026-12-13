/* =========================================================
   GRAVITY WELL – Level Definitions & Educational Content
   ========================================================= */

(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 1,
      name: 'GRAVITY BASICS',
      title: 'Level 1 – Gravity Basics',
      difficulty: 'Easy',
      difficultyClass: 'diff-easy',
      description:
        'Learn how a massive planet bends a spacecraft trajectory through gravitational attraction.',
      maxAttempts: 8,
      baseScore: 1000,
      attemptBonus: 150,
      predictionFrames: 220,
      shipStart: { x: 140, y: 360 },
      portal: { x: 1055, y: 360, radius: 30 },
      bodies: [
        {
          id: 'p1-atlas',
          name: 'Planet Atlas',
          type: 'planet',
          x: 600,
          y: 360,
          radius: 58,
          mass: 6500,
          fieldRadius: 230,
          colorCore: '#5ce1e6',
          colorMid: '#2a6fdb',
          colorEdge: '#10255a',
          glowColor: 'rgba(0, 240, 255, 0.32)',
          rotationSpeed: 0.0045
        }
      ],
      obstacles: [],
      completionTitle: 'LEVEL 1 COMPLETED!',
      completionExplanation:
        'Gravitational Attraction: According to Newton\'s law of universal gravitation, massive objects pull passing spacecraft inward. Because launching straight at the planet causes a crash, aiming slightly off-center lets gravity bend your trajectory smoothly into the portal!'
    },
    {
      id: 2,
      name: 'ORBITAL CHALLENGE',
      title: 'Level 2 – Orbital Challenge',
      difficulty: 'Medium',
      difficultyClass: 'diff-medium',
      description:
        'Combine the gravitational pull of two planets with different masses while dodging moving asteroids.',
      maxAttempts: 6,
      baseScore: 1500,
      attemptBonus: 220,
      predictionFrames: 240,
      shipStart: { x: 130, y: 520 },
      portal: { x: 1060, y: 190, radius: 30 },
      bodies: [
        {
          id: 'p2-titan',
          name: 'Titan Prime (Heavy)',
          type: 'planet',
          x: 455,
          y: 250,
          radius: 50,
          mass: 7200,
          fieldRadius: 225,
          colorCore: '#72efdd',
          colorMid: '#3a86ff',
          colorEdge: '#1b1b6b',
          glowColor: 'rgba(58, 134, 255, 0.36)',
          rotationSpeed: 0.005
        },
        {
          id: 'p2-lyra',
          name: 'Lyra (Lighter)',
          type: 'planet',
          x: 775,
          y: 465,
          radius: 38,
          mass: 4100,
          fieldRadius: 185,
          colorCore: '#e0aaff',
          colorMid: '#9d4edd',
          colorEdge: '#3c096c',
          glowColor: 'rgba(157, 78, 221, 0.36)',
          rotationSpeed: -0.0065
        }
      ],
      obstacles: [
        {
          id: 'ast-2a',
          motion: 'patrol',
          cx: 310,
          cy: 390,
          dx: 0,
          dy: 75,
          speed: 0.022,
          phase: 0,
          radius: 17
        },
        {
          id: 'ast-2b',
          motion: 'orbit',
          cx: 615,
          cy: 355,
          orbitRadius: 86,
          angularSpeed: 0.018,
          startAngle: 0.8,
          radius: 18
        },
        {
          id: 'ast-2c',
          motion: 'patrol',
          cx: 920,
          cy: 315,
          dx: 48,
          dy: -55,
          speed: 0.024,
          phase: 1.6,
          radius: 17
        }
      ],
      completionTitle: 'LEVEL 2 COMPLETED!',
      completionExplanation:
        'Orbital Motion & Combined Gravity: Your spacecraft simultaneously feels gravitational pull from both planets. Balancing launch velocity against combined gravity lets you curve around massive bodies in orbital arcs while avoiding hazards!'
    },
    {
      id: 3,
      name: 'BLACK HOLE ESCAPE',
      title: 'Level 3 – Black Hole Escape',
      difficulty: 'Hard',
      difficultyClass: 'diff-hard',
      description:
        'Escape a powerful central black hole using gravity assists from smaller planets and navigate past space debris.',
      maxAttempts: 5,
      baseScore: 2200,
      attemptBonus: 320,
      predictionFrames: 240,
      shipStart: { x: 130, y: 485 },
      portal: { x: 1060, y: 205, radius: 30 },
      bodies: [
        {
          id: 'bh-singularity',
          name: 'Singularity X-9',
          type: 'blackhole',
          x: 600,
          y: 350,
          radius: 30,
          dangerRadius: 74,
          mass: 11200,
          fieldRadius: 270,
          glowColor: 'rgba(255, 51, 102, 0.38)',
          rotationSpeed: 0.028
        },
        {
          id: 'p3-vesta',
          name: 'Vesta Minor',
          type: 'planet',
          x: 345,
          y: 175,
          radius: 31,
          mass: 3200,
          fieldRadius: 155,
          colorCore: '#80ffdb',
          colorMid: '#06d6a0',
          colorEdge: '#073b4c',
          glowColor: 'rgba(6, 214, 160, 0.34)',
          rotationSpeed: 0.007
        },
        {
          id: 'p3-kronos',
          name: 'Kronos Minor',
          type: 'planet',
          x: 850,
          y: 525,
          radius: 33,
          mass: 3600,
          fieldRadius: 165,
          colorCore: '#ffd166',
          colorMid: '#f77f00',
          colorEdge: '#5f0f40',
          glowColor: 'rgba(255, 209, 102, 0.34)',
          rotationSpeed: -0.006
        }
      ],
      obstacles: [
        {
          id: 'ast-3a',
          motion: 'static',
          x: 475,
          y: 520,
          radius: 19
        },
        {
          id: 'ast-3b',
          motion: 'static',
          x: 735,
          y: 175,
          radius: 19
        },
        {
          id: 'ast-3c',
          motion: 'patrol',
          cx: 320,
          cy: 340,
          dx: 38,
          dy: -38,
          speed: 0.022,
          phase: 0.5,
          radius: 16
        },
        {
          id: 'ast-3d',
          motion: 'patrol',
          cx: 910,
          cy: 345,
          dx: 0,
          dy: 65,
          speed: 0.024,
          phase: 2.1,
          radius: 17
        }
      ],
      completionTitle: 'LEVEL 3 COMPLETED!',
      completionExplanation:
        'Strong Gravitational Fields & Escape Trajectories: A black hole bends trajectories sharply as distance decreases (1/r²). Entering its danger zone traps the ship, but high-speed slingshot trajectories aided by outer planets allow you to escape into the portal!'
    }
  ];

  global.GRAVITY_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
