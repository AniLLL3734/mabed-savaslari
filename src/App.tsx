import React, { useEffect, useRef, useState } from 'react';
import { GameEngine, GameStats, Team, Command, UnitType, CANVAS_WIDTH, CANVAS_HEIGHT } from './game/Engine';
import { Play, Shield, Swords, Pickaxe, Crosshair } from 'lucide-react';

export default function App() {
    const [gameState, setGameState] = useState<'intro' | 'playing' | 'gameover'>('intro');
    const [stats, setStats] = useState<GameStats | null>(null);
    const [winner, setWinner] = useState<Team | null>(null);
    const [finalStats, setFinalStats] = useState<any>(null);
    const [command, setCommand] = useState<Command>('attack');
    const [bestScore, setBestScore] = useState<number | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const engineRef = useRef<GameEngine | null>(null);

    useEffect(() => {
        const saved = localStorage.getItem('mabed_best_score');
        if (saved) setBestScore(parseInt(saved, 10));
    }, []);

    const startGame = () => {
        setGameState('playing');
        setWinner(null);
        setFinalStats(null);
        setCommand('attack');

        setTimeout(() => {
            if (canvasRef.current) {
                engineRef.current = new GameEngine(
                    canvasRef.current,
                    (newStats) => setStats(newStats),
                    (winTeam, endStats) => {
                        setWinner(winTeam);
                        setFinalStats(endStats);
                        setGameState('gameover');

                        if (winTeam === 'player') {
                            const currentBest = localStorage.getItem('mabed_best_score');
                            if (!currentBest || endStats.time < parseInt(currentBest, 10)) {
                                localStorage.setItem('mabed_best_score', Math.floor(endStats.time).toString());
                                setBestScore(Math.floor(endStats.time));
                            }
                        }
                    }
                );
                engineRef.current.start();
            }
        }, 100);
    };

    const handleCommand = (cmd: Command) => {
        setCommand(cmd);
        if (engineRef.current) engineRef.current.setCommand(cmd);
    };

    const buyUnit = (type: UnitType) => {
        if (engineRef.current) engineRef.current.buyUnit(type);
    };

    const upgradeStat = (type: 'meleeHp' | 'meleeDamage' | 'archerHp' | 'archerDamage') => {
        if (engineRef.current && stats && stats.skillPoints > 0) {
            engineRef.current.upgrade(type);
        }
    };

    return (
        <div className="w-screen h-screen bg-slate-50 flex flex-col items-center justify-center overflow-hidden relative font-sans">
            {gameState === 'intro' && (
                <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/80 backdrop-blur-xl transition-all duration-1000">
                    <div className="text-center space-y-8">
                        <h1 className="text-6xl md:text-8xl font-light tracking-tighter text-slate-900">
                            OYUNMABEDI
                        </h1>
                        <p className="text-sm tracking-[0.2em] text-slate-500 uppercase">
                            MABED SAVAŞLARI
                        </p>
                        <div className="max-w-xl mx-auto bg-white/50 p-6 rounded-2xl border border-white/40 shadow-sm text-left space-y-3">
                            <h3 className="font-bold text-slate-800 text-lg border-b border-slate-200 pb-2">Oyunun Amacı ve Nasıl Oynanır?</h3>
                            <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
                                <li><strong>Amaç:</strong> Kendi mabedini savun ve düşman mabedini yık. Düşman kulesi yıkıldığında yeni seviyeye geçersin!</li>
                                <li><strong>Altın:</strong> Madenciler altın getirir. Ayrıca kuleler kendi kendine aralıklarla 50 altın üretir.</li>
                                <li><strong>Ordu:</strong> Altınınla birimler üret. Okçular arka planda güvenle atak yaparken kılıçlılar öne atılır.</li>
                                <li><strong>Komut:</strong> Saldır komutuyla düşman mabedine ilerle veya Savun komutuyla kendi mabedini koru.</li>
                            </ul>
                        </div>
                        <div className="pt-8">
                            <button
                                onClick={startGame}
                                className="group relative px-12 py-4 bg-slate-900 text-white rounded-full overflow-hidden shadow-2xl hover:shadow-slate-900/20 transition-all duration-500"
                            >
                                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out"></div>
                                <span className="relative flex items-center gap-3 text-lg font-medium tracking-wide">
                                    <Play className="w-5 h-5 fill-current" /> OYNA
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {gameState === 'playing' && (
                <div className="relative w-full h-full flex items-center justify-center bg-slate-100">
                    {/* HUD Top */}
                    {stats && (
                        <div className="absolute top-6 left-1/2 -translate-x-1/2 w-full max-w-5xl px-6 flex justify-between items-start z-10">
                            {/* Player Stats */}
                            <div className="flex flex-col gap-2 w-64">
                                <div className="px-4 py-2 bg-white/60 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Altın</span>
                                    <span className="text-lg font-bold text-amber-500">{stats.playerGold}G</span>
                                </div>
                                <div className="px-4 py-3 bg-white/60 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm">
                                    <div className="flex justify-between mb-1">
                                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Mabed</span>
                                        <span className="text-xs font-bold text-blue-600">{stats.playerCastleHp}</span>
                                    </div>
                                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-500 transition-all duration-300"
                                            style={{ width: `${Math.max(0, (stats.playerCastleHp / stats.playerCastleMaxHp) * 100)}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>

                            {/* Command Center */}
                            <div className="flex flex-col items-center gap-2">
                                <div className="px-6 py-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-full text-sm font-bold shadow-md tracking-wider">
                                    SEVİYE {stats.level || 1}
                                </div>
                                {(stats.skillPoints || 0) > 0 && (
                                    <div className="text-xs font-bold text-amber-600 bg-amber-100 px-3 py-1 rounded-full animate-pulse border border-amber-300 shadow-sm mt-1">
                                        + {stats.skillPoints} BEKLEYEN PUAN
                                    </div>
                                )}
                                <div className="flex gap-2 p-2 bg-white/60 backdrop-blur-md rounded-full border border-white/40 shadow-sm mt-2">
                                    <button
                                        onClick={() => handleCommand('defend')}
                                        className={`px-6 py-2 rounded-full flex items-center gap-2 text-sm font-medium transition-all ${command === 'defend' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-600 hover:bg-white/50'}`}
                                    >
                                        <Shield className="w-4 h-4" /> Savun
                                    </button>
                                    <button
                                        onClick={() => handleCommand('attack')}
                                        className={`px-6 py-2 rounded-full flex items-center gap-2 text-sm font-medium transition-all ${command === 'attack' ? 'bg-red-600 text-white shadow-md' : 'text-slate-600 hover:bg-white/50'}`}
                                    >
                                        <Swords className="w-4 h-4" /> Saldır
                                    </button>
                                </div>
                            </div>

                            {/* Enemy Stats */}
                            <div className="flex flex-col gap-2 w-64 items-end">
                                <div className="px-4 py-3 bg-white/60 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm w-full">
                                    <div className="flex justify-between mb-1">
                                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Düşman</span>
                                        <span className="text-xs font-bold text-red-600">{stats.enemyCastleHp}</span>
                                    </div>
                                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden flex justify-end">
                                        <div
                                            className="h-full bg-red-500 transition-all duration-300"
                                            style={{ width: `${Math.max(0, (stats.enemyCastleHp / stats.enemyCastleMaxHp) * 100)}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Game Canvas Container - Adjust to fit without scroll */}
                    <div className="flex-1 w-full flex items-center justify-center p-4 md:p-8 min-h-0 overscroll-none touch-none">
                        <div className="w-full h-full max-h-[70vh] aspect-[4/1] shadow-2xl rounded-3xl overflow-hidden border border-slate-300 bg-white relative flex items-center justify-center">
                            <canvas
                                ref={canvasRef}
                                width={CANVAS_WIDTH}
                                height={CANVAS_HEIGHT}
                                className="w-full h-full object-contain bg-slate-100 block"
                            />
                        </div>
                    </div>

                    {/* Production Bottom */}
                    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4 p-3 bg-white/60 backdrop-blur-xl rounded-3xl border border-white/50 shadow-xl">
                        <button
                            onClick={() => buyUnit('miner')}
                            disabled={!stats || stats.playerGold < 50}
                            className="flex flex-col items-center gap-1 px-6 py-3 rounded-2xl bg-white/80 hover:bg-white transition-all disabled:opacity-50 disabled:hover:bg-white/80 shadow-sm"
                        >
                            <Pickaxe className="w-6 h-6 text-slate-700" />
                            <span className="text-xs font-semibold text-slate-800">Madenci</span>
                            <span className="text-[10px] font-bold text-amber-500">50G</span>
                        </button>
                        <button
                            onClick={() => buyUnit('melee')}
                            disabled={!stats || stats.playerGold < 100}
                            className="flex flex-col items-center gap-1 px-6 py-3 rounded-2xl bg-white/80 hover:bg-white transition-all disabled:opacity-50 disabled:hover:bg-white/80 shadow-sm"
                        >
                            <Swords className="w-6 h-6 text-slate-700" />
                            <span className="text-xs font-semibold text-slate-800">Kılıçlı</span>
                            <span className="text-[10px] font-bold text-amber-500">100G</span>
                        </button>
                        <button
                            onClick={() => buyUnit('archer')}
                            disabled={!stats || stats.playerGold < 150}
                            className="flex flex-col items-center gap-1 px-6 py-3 rounded-2xl bg-white/80 hover:bg-white transition-all disabled:opacity-50 disabled:hover:bg-white/80 shadow-sm"
                        >
                            <Crosshair className="w-6 h-6 text-slate-700" />
                            <span className="text-xs font-semibold text-slate-800">Okçu</span>
                            <span className="text-[10px] font-bold text-amber-500">150G</span>
                        </button>
                    </div>

                    {/* Skill Upgrades Panel */}
                    {stats && stats.skillPoints > 0 && (
                        <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col gap-3 p-4 bg-white/80 backdrop-blur-xl rounded-3xl border border-amber-200 shadow-2xl z-20 w-64">
                            <div className="text-center font-bold text-slate-800 border-b border-amber-200 pb-2 mb-2">Becerileri Geliştir</div>

                            <button onClick={() => upgradeStat('meleeDamage')} className="text-left w-full hover:bg-white p-2 rounded-xl transition-all border border-transparent hover:border-amber-200 shadow-sm flex justify-between items-center group">
                                <span className="text-sm font-semibold text-slate-700">Kılıçlı Hasarı</span>
                                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded font-bold group-hover:bg-amber-500 group-hover:text-white transition-colors">Yükselt (+5)</span>
                            </button>
                            <button onClick={() => upgradeStat('meleeHp')} className="text-left w-full hover:bg-white p-2 rounded-xl transition-all border border-transparent hover:border-amber-200 shadow-sm flex justify-between items-center group">
                                <span className="text-sm font-semibold text-slate-700">Kılıçlı Canı</span>
                                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded font-bold group-hover:bg-amber-500 group-hover:text-white transition-colors">Yükselt (+30)</span>
                            </button>
                            <button onClick={() => upgradeStat('archerDamage')} className="text-left w-full hover:bg-white p-2 rounded-xl transition-all border border-transparent hover:border-amber-200 shadow-sm flex justify-between items-center group">
                                <span className="text-sm font-semibold text-slate-700">Okçu Hasarı</span>
                                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded font-bold group-hover:bg-amber-500 group-hover:text-white transition-colors">Yükselt (+6)</span>
                            </button>
                            <button onClick={() => upgradeStat('archerHp')} className="text-left w-full hover:bg-white p-2 rounded-xl transition-all border border-transparent hover:border-amber-200 shadow-sm flex justify-between items-center group">
                                <span className="text-sm font-semibold text-slate-700">Okçu Canı</span>
                                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded font-bold group-hover:bg-amber-500 group-hover:text-white transition-colors">Yükselt (+15)</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {gameState === 'gameover' && (
                <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-xl">
                    <div className="text-center space-y-6 p-12 bg-white rounded-[3rem] shadow-2xl max-w-lg w-full">
                        <h2 className={`text-4xl font-bold tracking-tight ${winner === 'player' ? 'text-blue-600' : 'text-red-600'}`}>
                            {winner === 'player' ? 'ŞANLI ZAFER' : 'MABED DÜŞTÜ'}
                        </h2>
                        <div className="space-y-2 text-slate-600">
                            <p className="text-lg">Ulaşılan Seviye: <span className="font-bold text-slate-900">{finalStats?.level || 1}</span></p>
                            <p className="text-lg">Süre: <span className="font-bold text-slate-900">{Math.floor(finalStats?.time || 0)}s</span></p>
                            <p className="text-lg">Toplanan Altın: <span className="font-bold text-amber-500">{finalStats?.gold || 0}G</span></p>
                            {bestScore && (
                                <p className="text-sm font-medium text-slate-400 pt-4 border-t border-slate-100">
                                    En İyi Süre: {bestScore}s
                                </p>
                            )}
                        </div>
                        <button
                            onClick={startGame}
                            className="mt-8 w-full py-4 bg-slate-900 text-white rounded-2xl font-medium hover:bg-slate-800 transition-colors"
                        >
                            TEKRAR OYNA
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
