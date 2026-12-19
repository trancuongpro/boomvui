/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BattleArena } from './components/BattleArena';
import { LobbyLocker } from './components/LobbyLocker';
import { SplashScreen } from './components/SplashScreen';
import { MAPS } from './data/botsAndMaps';
import { MapConfig, MatchSummary, PlayerProfile } from './types/game';
import { loadProfile, saveProfile } from './utils/storage';

type ScreenState = 'splash' | 'lobby' | 'battle';

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const loaded = loadProfile();
    soundEngine.setEnabled(loaded.soundEnabled);
    return loaded;
  });

  const [screen, setScreen] = useState<ScreenState>('splash');
  const [activeMap, setActiveMap] = useState<MapConfig>(MAPS[0]);
  const [matchNonce, setMatchNonce] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const updateProfile = useCallback((next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
  }, []);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    const nextSound = !profile.soundEnabled;
    soundEngine.setEnabled(nextSound);
    if (nextSound) {
      soundEngine.playUiClick();
    }
    updateProfile({ ...profile, soundEnabled: nextSound });
  }, [profile, updateProfile]);

  const requestEnterFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    soundEngine.playUiClick();
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      requestEnterFullscreen();
    }
  }, [requestEnterFullscreen]);

  // Attempt fullscreen on first user interaction (default fullscreen, ESC returns to windowed)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);

    const onFirstGesture = () => {
      soundEngine.unlock();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('pointerdown', onFirstGesture);
    };
  }, []);

  const handleSplashComplete = useCallback(() => {
    setScreen('lobby');
  }, []);

  const handleStartMatch = useCallback((map: MapConfig) => {
    setActiveMap(map);
    setMatchNonce((n) => n + 1);
    setScreen('battle');
  }, []);

  const handleMatchFinished = useCallback(
    (summary: MatchSummary) => {
      if (summary.isDraw) return;
      const playerRes = summary.results.find((r) => r.isPlayer);
      const reward = playerRes?.goldReward ?? 0;
      const won = playerRes?.placement === 1;
      setProfile((prev) => {
        const updated: PlayerProfile = {
          ...prev,
          gold: prev.gold + reward,
          matchesPlayed: prev.matchesPlayed + 1,
          wins: prev.wins + (won ? 1 : 0),
        };
        saveProfile(updated);
        return updated;
      });
    },
    []
  );

  const handleExitToLobby = useCallback(() => {
    soundEngine.stopMusic();
    setScreen('lobby');
  }, []);

  const handlePlayAgain = useCallback(() => {
    soundEngine.stopMusic();
    const randomMap = MAPS[Math.floor(Math.random() * MAPS.length)];
    setActiveMap(randomMap);
    setMatchNonce((n) => n + 1);
  }, []);

  return (
    <div className="w-full h-full overflow-hidden bg-slate-900">
      {screen === 'splash' && (
        <SplashScreen
          soundEnabled={profile.soundEnabled}
          onToggleSound={handleToggleSound}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onComplete={handleSplashComplete}
        />
      )}

      {screen === 'lobby' && (
        <LobbyLocker
          profile={profile}
          onUpdateProfile={updateProfile}
          onStartMatch={handleStartMatch}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleSound={handleToggleSound}
        />
      )}

      {screen === 'battle' && (
        <BattleArena
          key={`${activeMap.id}_${matchNonce}`}
          map={activeMap}
          profile={profile}
          isFullscreen={isFullscreen}
          soundEnabled={profile.soundEnabled}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleSound={handleToggleSound}
          onMatchFinished={handleMatchFinished}
          onExitToLobby={handleExitToLobby}
          onPlayAgain={handlePlayAgain}
        />
      )}
    </div>
  );
}
