import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, RotateCcw, Trophy, Github, Linkedin, Leaf } from 'lucide-react';

const GITHUB_URL = "https://github.com/Barrsum/Wander-Jump-Game.git";
const LINKEDIN_URL = "https://www.linkedin.com/in/ram-bapat-barrsum-diamos";

type GameState = 'start' | 'playing' | 'gameover';

// --- Game Constants (Dino Style) ---
const GAME_W = 800;
const GAME_H = 300;
const FLOOR_Y = 240;
const GRAVITY = 0.8;
const JUMP_VELOCITY = -12.5;
const BASE_SPEED = 6.0;

interface Obstacle {
  id: number;
  x: number;
  w: number;
  h: number;
  passed: boolean;
  type: 'small' | 'large' | 'cluster';
}

interface Cloud {
  id: number;
  x: number;
  y: number;
  scale: number;
  speed: number;
}

interface PhysicsState {
  playerY: number;
  playerVelocity: number;
  isGrounded: boolean;
  speedMultiplier: number;
  obstacles: Obstacle[];
  clouds: Cloud[];
  score: number;
  frames: number;
  groundOffset: number;
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('start');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [, setRenderTick] = useState(0);

  const physics = useRef<PhysicsState>({
    playerY: FLOOR_Y,
    playerVelocity: 0,
    isGrounded: true,
    speedMultiplier: 1.0,
    obstacles: [],
    clouds: [],
    score: 0,
    frames: 0,
    groundOffset: 0
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const inputRef = useRef({ keys: new Set<string>(), isMouseDown: false });

  // Initialize some background clouds
  useEffect(() => {
    const clouds: Cloud[] = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({
        id: Math.random(),
        x: Math.random() * GAME_W,
        y: 40 + Math.random() * 80,
        scale: 0.5 + Math.random() * 0.5,
        speed: 0.2 + Math.random() * 0.5
      });
    }
    physics.current.clouds = clouds;
  }, []);

  const resetPhysics = () => {
    const freshClouds = physics.current.clouds; // Keep clouds across resets
    physics.current = {
      playerY: FLOOR_Y,
      playerVelocity: 0,
      isGrounded: true,
      speedMultiplier: 1.0,
      obstacles: [],
      clouds: freshClouds,
      score: 0,
      frames: 0,
      groundOffset: 0
    };
    setScore(0);
    setRenderTick(t => t + 1);
  };

  const handleGameOver = useCallback(() => {
    setGameState('gameover');
    setBestScore(prev => Math.max(prev, physics.current.score));
  }, []);

  const spawnObstacle = (state: PhysicsState) => {
    const r = Math.random();
    let type: 'small' | 'large' | 'cluster' = 'small';
    let w = 20, h = 35;

    if (state.score > 200 && r > 0.7) {
      type = 'cluster';
      w = 50; h = 30;
    } else if (state.score > 100 && r > 0.4) {
      type = 'large';
      w = 30; h = 48;
    }

    state.obstacles.push({ id: state.frames, x: GAME_W + 50, w, h, passed: false, type });
  };

  const updatePhysics = useCallback(() => {
    const state = physics.current;
    state.frames++;
    
    // Scale speed organically (Dino style)
    state.speedMultiplier = 1.0 + Math.min(state.score * 0.0005, 1.0);
    const currentSpeed = BASE_SPEED * state.speedMultiplier;
    
    state.groundOffset = (state.groundOffset + currentSpeed) % 40;

    // Score increases passively by surviving
    if (state.frames % 5 === 0) {
      state.score += 1;
      setScore(state.score);
    }

    const isPressing = inputRef.current.keys.has('Space') || inputRef.current.keys.has('ArrowUp') || inputRef.current.isMouseDown;
    
    // Jump trigger
    if (isPressing && state.isGrounded) {
      state.playerVelocity = JUMP_VELOCITY;
      state.isGrounded = false;
    }
    
    // Short jump logic: drop faster if space released early
    if (!isPressing && !state.isGrounded && state.playerVelocity < -4) {
      state.playerVelocity += GRAVITY * 1.5;
    }

    // Apply gravity
    if (!state.isGrounded) {
      state.playerVelocity += GRAVITY;
      state.playerY += state.playerVelocity;
      
      if (state.playerY >= FLOOR_Y) {
        state.playerY = FLOOR_Y;
        state.playerVelocity = 0;
        state.isGrounded = true;
      }
    }

    // Clouds
    for (const c of state.clouds) {
      c.x -= c.speed * state.speedMultiplier;
      if (c.x < -100) {
        c.x = GAME_W + 50;
        c.y = 40 + Math.random() * 80;
      }
    }

    // Obstacle Spacing logic & Spawning
    const lastOb = state.obstacles[state.obstacles.length - 1];
    const distToLast = lastOb ? GAME_W - lastOb.x : GAME_W;
    // Minimum gap depends on speed
    const minGap = 280 + (currentSpeed * 15); 
    
    if (state.frames > 60 && distToLast > minGap && Math.random() < 0.04) {
      spawnObstacle(state);
    }

    const playerW = 32;
    const playerH = 32;
    // Define simple rect hitboxes. Shrink hitboxes slightly for a more forgiving feel.
    const hPadding = 6;
    const px = 60 + hPadding;
    const py = state.playerY - playerH + hPadding;
    const pw = playerW - hPadding * 2;
    const ph = playerH - hPadding * 2;

    // Obstacle updating and collision
    for (let i = state.obstacles.length - 1; i >= 0; i--) {
      const ob = state.obstacles[i];
      ob.x -= currentSpeed;

      const obY = FLOOR_Y - ob.h;
      const ox = ob.x + 4; // slight padding
      const oy = obY + 4;
      const ow = ob.w - 8;
      const oh = ob.h - 4;

      // Basic AABB Collision
      if (px < ox + ow && px + pw > ox && py < oy + oh && py + ph > oy) {
         handleGameOver();
         return;
      }

      // Cleanup
      if (ob.x + ob.w < -50) {
        state.obstacles.splice(i, 1);
      }
    }
  }, [handleGameOver]);

  // RequestAnimationFrame Game Loop
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>();
  const accumulatorRef = useRef(0);
  const MS_PER_UPDATE = 1000 / 60; 

  const gameLoop = useCallback((time: number) => {
    if (gameStateRef.current !== 'playing') {
      lastTimeRef.current = undefined; 
      return;
    }

    if (!lastTimeRef.current) lastTimeRef.current = time;
    const dt = time - lastTimeRef.current;
    lastTimeRef.current = time;

    let acc = accumulatorRef.current;
    if (dt > 250) acc = MS_PER_UPDATE; 
    else acc += dt;

    let updated = false;
    while (acc >= MS_PER_UPDATE) {
      updatePhysics();
      acc -= MS_PER_UPDATE;
      updated = true;
      if (gameStateRef.current !== 'playing') break; 
    }
    accumulatorRef.current = acc;

    if (updated) {
      setRenderTick(t => t + 1); 
    }

    requestRef.current = requestAnimationFrame(gameLoop);
  }, [updatePhysics]);

  useEffect(() => {
    if (gameState === 'playing') {
      requestRef.current = requestAnimationFrame(gameLoop);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, gameLoop]);

  // Input Listeners
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        if(e.code === 'Space') e.preventDefault();
        inputRef.current.keys.add(e.code);
        if (gameState === 'start' || gameState === 'gameover') {
          resetPhysics();
          setGameState('playing');
        }
      }
    };
    const up = (e: KeyboardEvent) => inputRef.current.keys.delete(e.code);
    
    window.addEventListener('keydown', down, { passive: false });
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [gameState]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    inputRef.current.isMouseDown = true;
    if (gameState === 'start' || gameState === 'gameover') {
      resetPhysics();
      setGameState('playing');
    }
  };
  
  const handlePointerUp = () => {
    inputRef.current.isMouseDown = false;
  };

  const state = physics.current;

  // Simple organic hop animation data
  const playerYOffset = state.isGrounded ? Math.sin(state.frames * 0.5) * 2 : 0; 
  const legOffset = state.isGrounded ? Math.sin(state.frames * 0.8) * 4 : 0;

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF7] text-[#2D332F] selection:bg-[#A3AD9E] selection:text-white font-sans">
      
      {/* Header */}
      <header className="w-full px-6 py-6 flex justify-between items-center z-50">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center text-[#A3AD9E]">
            <Leaf size={24} />
          </div>
          <div className="flex flex-col">
            <h1 className="text-xl font-serif font-bold tracking-tight text-[#2D332F] leading-none mb-1">Wander</h1>
            <span className="text-[10px] font-sans font-medium text-[#A3AD9E] tracking-widest uppercase">Organic Runner</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
             <span className="font-mono text-2xl font-bold tracking-widest">{score.toString().padStart(5, '0')}</span>
             <span className="text-[10px] uppercase tracking-widest text-[#A3AD9E] font-bold">HI {bestScore.toString().padStart(5, '0')}</span>
          </div>
        </div>
      </header>

      {/* Main Game Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 lg:p-6 w-full">
        <div 
          className="relative w-full max-w-[800px] aspect-[8/3] max-h-[50vh] bg-white rounded-3xl overflow-hidden organic-shadow border border-[#EFECE5] touch-none select-none my-auto"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerOut={handlePointerUp}
        >
          {/* SVG Game Layer */}
          <svg viewBox={`0 0 ${GAME_W} ${GAME_H}`} preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
            <defs>
              <pattern id="soilPattern" x={-state.groundOffset} y="0" width="40" height="20" patternUnits="userSpaceOnUse">
                 <circle cx="10" cy="8" r="1.5" fill="#E8E4DB" />
                 <circle cx="28" cy="14" r="1" fill="#E8E4DB" />
                 <circle cx="20" cy="4" r="1" fill="#E8E4DB" />
                 <circle cx="36" cy="6" r="1.5" fill="#E8E4DB" />
              </pattern>
            </defs>

            {/* Clouds (Parallax) */}
            {state.clouds.map(c => (
               <g key={c.id} transform={`translate(${c.x}, ${c.y}) scale(${c.scale})`} fill="#F4F1E9" opacity="0.8">
                 <circle cx="0" cy="0" r="20" />
                 <circle cx="25" cy="-5" r="25" />
                 <circle cx="50" cy="5" r="20" />
                 <rect x="0" y="5" width="50" height="15" />
               </g>
            ))}

            {/* Horizon Line & Ground */}
            <line x1="0" y1={FLOOR_Y} x2={GAME_W} y2={FLOOR_Y} stroke="#2D332F" strokeWidth="2" strokeLinecap="round" />
            <rect x="0" y={FLOOR_Y} width={GAME_W} height={GAME_H - FLOOR_Y} fill="url(#soilPattern)" />

            {/* Obstacles (Organic Rocks/Plants) */}
            {state.obstacles.map(ob => {
              const oY = FLOOR_Y;
              
              if (ob.type === 'small') {
                return (
                  <path 
                    key={ob.id} 
                    d={`M ${ob.x} ${oY} Q ${ob.x + ob.w/2} ${oY - ob.h * 1.2} ${ob.x + ob.w} ${oY} Z`} 
                    fill="#A3AD9E" 
                    stroke="#2D332F"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                );
              } else if (ob.type === 'large') {
                return (
                  <g key={ob.id}>
                    <path 
                      d={`M ${ob.x} ${oY} Q ${ob.x + ob.w/2} ${oY - ob.h * 1.1} ${ob.x + ob.w} ${oY} Z`} 
                      fill="#A3AD9E" 
                      stroke="#2D332F" strokeWidth="2" strokeLinejoin="round"
                    />
                    <path 
                      d={`M ${ob.x + 10} ${oY} Q ${ob.x + ob.w/2 + 8} ${oY - ob.h * 0.7} ${ob.x + ob.w + 10} ${oY} Z`} 
                      fill="#8B9D83" 
                      stroke="#2D332F" strokeWidth="2" strokeLinejoin="round"
                    />
                  </g>
                );
              } else {
                // cluster
                return (
                  <g key={ob.id}>
                    <path d={`M ${ob.x} ${oY} Q ${ob.x + 15} ${oY - ob.h} ${ob.x + 25} ${oY} Z`} fill="#A3AD9E" stroke="#2D332F" strokeWidth="2" strokeLinejoin="round" />
                    <path d={`M ${ob.x + 20} ${oY} Q ${ob.x + 35} ${oY - ob.h * 0.8} ${ob.x + 45} ${oY} Z`} fill="#8B9D83" stroke="#2D332F" strokeWidth="2" strokeLinejoin="round" />
                    <path d={`M ${ob.x + 10} ${oY} Q ${ob.x + 25} ${oY - ob.h * 1.2} ${ob.x + 35} ${oY} Z`} fill="#72826A" stroke="#2D332F" strokeWidth="2" strokeLinejoin="round" />
                  </g>
                );
              }
            })}

            {/* Main Character (Soft organic shape) */}
            <g transform={`translate(60, ${state.playerY - 32 + playerYOffset})`}>
               {/* Legs (only animate when grounded) */}
               {state.isGrounded ? (
                 <>
                   <line x1="10" y1="30" x2={10 - legOffset} y2="38" stroke="#2D332F" strokeWidth="3" strokeLinecap="round" />
                   <line x1="22" y1="30" x2={22 + legOffset} y2="38" stroke="#2D332F" strokeWidth="3" strokeLinecap="round" />
                 </>
               ) : (
                 <>
                   <line x1="10" y1="30" x2="6" y2="36" stroke="#2D332F" strokeWidth="3" strokeLinecap="round" />
                   <line x1="22" y1="30" x2="26" y2="36" stroke="#2D332F" strokeWidth="3" strokeLinecap="round" />
                 </>
               )}
               
               {/* Body */}
               <rect x="0" y="0" width="32" height="32" rx="12" fill="#2D332F" />
               <rect x="0" y="4" width="32" height="28" rx="12" fill="#3D453F" />
               
               {/* Eye */}
               <circle cx="22" cy="12" r="4" fill="#FDFBF7" />
               <circle cx={state.isGrounded ? 24 : 22} cy="12" r="2" fill="#2D332F" />
               
               {/* Little leaf on head */}
               <path d="M 16 0 Q 20 -8 26 -6 Q 22 -2 16 0 Z" fill="#A3AD9E" />
            </g>
          </svg>

          {/* Menus via Framer Motion */}
          <AnimatePresence>
            
            {/* START SCREEN */}
            {gameState === 'start' && (
              <motion.div 
                key="start"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -20 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 backdrop-blur-[2px] z-30"
              >
                <div className="flex flex-col items-center">
                  <div className="bg-[#2D332F] text-[#FDFBF7] px-4 py-1.5 rounded-full mb-6 font-mono text-[10px] font-bold tracking-widest uppercase">
                    Press Space to Start
                  </div>
                  <h2 className="text-4xl sm:text-5xl font-serif text-[#2D332F] mb-6">Wander</h2>
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={(e) => { e.stopPropagation(); resetPhysics(); setGameState('playing'); }}
                    className="flex items-center gap-3 px-8 py-3 bg-[#A3AD9E] text-white rounded-full font-sans font-medium text-lg hover:bg-[#8B9D83] transition-colors"
                  >
                    <Play fill="currentColor" size={20} />
                    Begin
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* GAME OVER SCREEN */}
            {gameState === 'gameover' && (
              <motion.div 
                key="gameover"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm z-30"
              >
                <div className="flex flex-col items-center">
                  <Trophy className="text-[#A3AD9E] mb-4" size={32} />
                  <h3 className="text-3xl font-serif text-[#2D332F] mb-2 tracking-tight">Well done.</h3>
                  <p className="text-sm font-sans text-[#72826A] mb-8 font-medium">You survived for {score} cycles.</p>
                  
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={(e) => { e.stopPropagation(); resetPhysics(); setGameState('playing'); }}
                    className="flex items-center justify-center gap-3 px-8 py-3 bg-[#2D332F] text-white rounded-full font-medium text-md transition-all shadow-md active:scale-95"
                  >
                    <RotateCcw size={18} />
                    Try Again
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </main>

      {/* Footer */}
      <footer className="w-full px-6 py-6 flex flex-col sm:flex-row justify-between items-center z-50 text-[#72826A] border-t border-[#EFECE5]">
        <div className="flex items-center gap-3 mb-4 sm:mb-0">
          <span className="font-sans text-[11px] sm:text-xs font-bold tracking-widest uppercase text-[#2D332F]">
            Ram Bapat
          </span>
          <div className="w-1 h-1 rounded-full bg-[#A3AD9E]"></div>
          <span className="font-sans text-[11px] sm:text-xs font-medium uppercase tracking-widest text-[#A3AD9E]">
            Day 20 • Wander
          </span>
        </div>
        
        <div className="flex items-center gap-5">
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#2D332F] transition-colors">
            <Github size={20} />
          </a>
          <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#0A66C2] transition-colors">
            <Linkedin size={20} />
          </a>
        </div>
      </footer>
    </div>
  );
}
