import { useEffect, useState } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../store/index.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";
import { InkIcon } from "../ui/InkIcon.tsx";
import { Camp } from "../ui/Camp.tsx";
import { Explore, QuestDialog } from "../ui/Explore.tsx";
import { Research } from "../ui/Research.tsx";
import { Character } from "../ui/Character.tsx";
import { Trail } from "../ui/Trail.tsx";
import { Journal } from "../ui/Journal.tsx";
import {
  SurvivalHUD,
  ResourceTray,
  Inventory,
  LatestAction,
} from "../ui/StageHUD.tsx";
import type { FocusRequest } from "../ui/Folio.tsx";
import {
  Intro,
  WorldBar,
  Goal,
  Events,
  TaskProgress,
  Ending,
} from "../ui/Journey.tsx";
import { Command } from "../ui/Command.tsx";
import { Settings } from "../ui/Settings.tsx";
import { Dialog } from "../ui/primitives.tsx";
import { Progression, UnlockNotice } from "../ui/Progression.tsx";
import { lockedTab } from "../game/experience.ts";
const TABS = [
  { id: "camp", name: "营地", label: "01" },
  { id: "explore", name: "远方", label: "02" },
  { id: "research", name: "研究", label: "03" },
  { id: "character", name: "人物", label: "04" },
  { id: "trail", name: "旅途", label: "05" },
  { id: "journal", name: "笔记", label: "06" },
];
function DebugObserver() {
  const store = useStore<RootState>();
  useEffect(() => {
    if (!import.meta.env.DEV && import.meta.env.MODE !== "playtest") return;
    const observer = { getState: () => store.getState().game };
    Object.assign(window, { __darkroom: observer });
    return () => {
      if (
        (window as unknown as { __darkroom?: unknown }).__darkroom === observer
      )
        delete (window as unknown as { __darkroom?: unknown }).__darkroom;
    };
  }, [store]);
  return null;
}
export default function GamePage() {
  const store = useStore<RootState>();
  const dispatch = useDispatchGame();
  const status = useGame((s) => s.status);
  const lit = useGame((s) => s.lit);
  const notes = useGame((s) => s.meta.journal.length);
  const points = useGame((s) => s.character.points);
  const researchLocked = useGame((s) => !!lockedTab(s, "research"));
  const trailLocked = useGame((s) => !!lockedTab(s, "trail"));
  const [growth, setGrowth] = useState<string | null>(null);
  const [growthResume, setGrowthResume] = useState(false);
  const [experienceEpoch, setExperienceEpoch] = useState(0);
  const [tab, setTab] = useState("camp");
  const [region, setRegion] = useState("forest");
  const [inventory, setInventory] = useState(false);
  const [eventHidden, setEventHidden] = useState(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest>({
    action: "",
    serial: 0,
  });
  const event = useGame((s) => s.event);
  const [settings, setSettings] = useState(false);
  const [command, setCommand] = useState(false);
  const [character, setCharacter] = useState(false);
  const [quest, setQuest] = useState<{ id: string; resume: boolean } | null>(
    null,
  );
  const [history, setHistory] = useState<string[]>([]);
  const [font, setFont] = useState(() => {
    try {
      return localStorage.getItem("darkroom.font") === "large"
        ? "large"
        : "normal";
    } catch {
      return "normal";
    }
  });
  const end = status === "dead" || status === "won";
  useEffect(() => {
    setEventHidden(false);
  }, [event]);
  useEffect(() => {
    try {
      localStorage.setItem("darkroom.font", font);
    } catch {
      /* Preference is optional. */
    }
  }, [font]);
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest("input,textarea,select,[contenteditable=true]") ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        e.key === "/" ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        setCommand(true);
      }
      if (
        e.code === "Space" &&
        !target.closest("button,a,summary,[role=button]")
      ) {
        const state = store.getState().game;
        if (["playing", "paused"].includes(state.status)) {
          e.preventDefault();
          dispatch(
            perform({ type: state.status === "playing" ? "pause" : "resume" }),
          );
        }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [dispatch, store]);
  function navigate(tab: string, action = "") {
    const locked = lockedTab(store.getState().game, tab);
    if (locked) {
      openGrowth(locked);
      return;
    }
    setTab(tab);
    setFocusRequest((previous) => ({ action, serial: previous.serial + 1 }));
    if (action.startsWith("explore:")) setRegion(action.slice(8));
    // Open the relevant leaf first; focusing never moves the document.
    if (action)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const element =
            document.querySelector<HTMLElement>(
              `[data-definition="${action}"]`,
            ) ||
            document.querySelector<HTMLElement>(`[data-action="${action}"]`);
          if (!element) return;
          element.focus({ preventScroll: true });
          element.classList.add("goal-highlight");
          window.setTimeout(
            () => element.classList.remove("goal-highlight"),
            1600,
          );
        }),
      );
  }
  function reset() {
    dispatch(perform({ type: "rebirth" }));
    setSettings(false);
    setRegion("forest");
    setGrowth(null);
    setExperienceEpoch((x) => x + 1);
    navigate("camp");
  }
  function openSettings() {
    if (store.getState().game.status === "playing")
      dispatch(perform({ type: "pause" }));
    setSettings(true);
  }
  function openGrowth(initial = "") {
    const resume = store.getState().game.status === "playing";
    if (resume) dispatch(perform({ type: "pause" }));
    setGrowthResume(resume);
    setGrowth(initial);
  }
  function closeGrowth() {
    setGrowth(null);
    if (growthResume && store.getState().game.status === "paused")
      dispatch(perform({ type: "resume" }));
  }
  function openQuest(id: string) {
    const resume = store.getState().game.status === "playing";
    if (resume) dispatch(perform({ type: "pause" }));
    setQuest({ id, resume });
  }
  function closeQuest() {
    if (quest?.resume && store.getState().game.status === "paused")
      dispatch(perform({ type: "resume" }));
    setQuest(null);
  }
  return (
    <div
      className={`game-shell stage-shell ${status === "ready" ? "stage-intro" : ""} ${font === "large" ? "large-text" : ""}`}
    >
      <DebugObserver />
      <header className="site-header">
        <a href="#" className="wordmark" onClick={(e) => e.preventDefault()}>
          <span className="mark"><InkIcon id="fire" /></span>
          <span>
            小黑屋<small>荒野生存手记</small>
          </span>
        </a>
        <div className="header-right">
          <span className="save-label">进度自动保存在此处</span>
          {status !== "ready" && (
            <button
              className="text-button growth-trigger"
              onClick={() => openGrowth()}
            >
              成长册 <span aria-hidden="true">✧</span>
            </button>
          )}
          <button
            className="text-button command-trigger"
            onClick={() => setCommand(true)}
          >
            行动 <kbd>/</kbd>
          </button>
          <button className="text-button" onClick={openSettings}>
            设置与存档
          </button>
        </div>
      </header>
      {status === "ready" ? (
        <Intro character={() => setCharacter(true)} />
      ) : (
        <>
          <div className="stage-status">
            <WorldBar />
            <SurvivalHUD
              inventory={() => setInventory(true)}
              command={() => setCommand(true)}
            />
          </div>
          <div className="stage-guidance">
            {!end && <Goal navigate={navigate} />}
            <div className="stage-progress">
              <TaskProgress />
              {event && (
                <button
                  className="event-call"
                  onClick={() => setEventHidden(false)}
                >
                  有人来了 · 回应来客
                </button>
              )}
            </div>
          </div>
          <main className={`game-stage stage-${tab}`}>
            {end ? (
              <Ending reset={reset} follow={navigate} />
            ) : (
              <>
                {tab === "camp" && (
                  <Camp focusRequest={focusRequest} prepare={navigate} />
                )}
                {tab === "explore" && (
                  <Explore
                    follow={navigate}
                    selected={region}
                    selectRegion={setRegion}
                    openQuest={openQuest}
                    followTrail={() => navigate("trail")}
                    focusRequest={focusRequest}
                  />
                )}
                {tab === "research" && <Research focusRequest={focusRequest} follow={navigate} />}
                {tab === "character" && <Character />}
                {tab === "trail" && <Trail prepare={navigate} />}
                {tab === "journal" && <Journal request={focusRequest} follow={navigate} />}
                <UnlockNotice key={experienceEpoch} open={openGrowth} />
              </>
            )}
          </main>
          <div className="stage-bottom">
            <ResourceTray inventory={() => setInventory(true)} />
            <LatestAction open={() => navigate("journal", "logs")} />
          </div>
          <nav className="game-tabs" aria-label="营地页面">
            {TABS.filter(
              (t) => lit || ["camp", "character", "journal"].includes(t.id),
            ).map((t) => (
              <button
                key={t.id}
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => navigate(t.id)}
                data-tab={t.id}
                aria-label={
                  t.id === "research" && researchLocked
                    ? "研究：建成工作台后开放"
                    : t.id === "trail" && trailLocked
                      ? "旅途：信标回应后开放"
                      : undefined
                }
                data-locked={
                  (t.id === "research" && researchLocked) ||
                  (t.id === "trail" && trailLocked) ||
                  undefined
                }
                title={
                  t.id === "research" && researchLocked
                    ? "建成工作台后开放 · 查看解锁条件"
                    : t.id === "trail" && trailLocked
                      ? "信标回应后开放 · 查看解锁条件"
                      : undefined
                }
              >
                <InkIcon id={{ camp: "fire", explore: "perception", research: "knowledge", character: "endurance", trail: "agility", journal: "library" }[t.id] || "knowledge"} />
                <small>
                  {(t.id === "research" && researchLocked) ||
                  (t.id === "trail" && trailLocked)
                    ? "⌑"
                    : t.label}
                </small>
                {t.name}
                {t.id === "character" && points > 0 && (
                  <span className="point-count">+{points}</span>
                )}
                {t.id === "journal" && notes > 0 && <span>{notes}</span>}
              </button>
            ))}
          </nav>
        </>
      )}
      {settings && (
        <Settings
          close={() => setSettings(false)}
          reset={reset}
          imported={() => {
            setRegion("forest");
            navigate("camp");
            setGrowth(null);
            setExperienceEpoch((x) => x + 1);
          }}
          font={font}
          setFont={setFont}
        />
      )}{" "}
      {command && (
        <Command
          close={() => setCommand(false)}
          history={history}
          remember={(text) => setHistory((h) => [text, ...h].slice(0, 30))}
        />
      )}{" "}
      {character && (
        <Dialog
          title="人物档案"
          close={() => setCharacter(false)}
          className="character-dialog"
        >
          <Character />
        </Dialog>
      )}
      {inventory && <Inventory close={() => setInventory(false)} />}
      {growth !== null && (
        <Progression
          key={growth}
          initial={growth}
          close={closeGrowth}
          navigate={navigate}
        />
      )}
      {event && !eventHidden && !settings && !quest && !end && (
        <Dialog
          key={event}
          title="营地来客"
          close={() => setEventHidden(true)}
          className="event-dialog"
        >
          <Events />
        </Dialog>
      )}
      {quest && <QuestDialog id={quest.id} close={closeQuest} />}
    </div>
  );
}
