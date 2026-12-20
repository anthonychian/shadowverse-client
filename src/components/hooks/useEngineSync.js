import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { socket } from "../../sockets";
import { applyEnginePayload } from "../../engine/sync";
import { setGameMode, setPlayerSlot } from "../../redux/GameStateSlice";

export function useEngineSync() {
  const dispatch = useDispatch();
  const gameMode = useSelector((s) => s.gameState.gameMode);
  const matchMode = useSelector((s) => s.gameState.matchMode);
  const playerSlot = useSelector((s) => s.gameState.playerSlot);

  const applyView = useCallback(
    (payload) => {
      applyEnginePayload(dispatch, payload, playerSlot);
    },
    [dispatch, playerSlot],
  );

  useEffect(() => {
    dispatch(setGameMode("manual"));
  }, [dispatch]);

  // Connect to authoritative server for both automated and ranked games
  const isAuthoritative = gameMode === "automated" || matchMode === "ranked";

  useEffect(() => {
    if (!isAuthoritative) return;

    const onBroadcast = (views) => {
      console.log('[useEngineSync] engine_state broadcast:', views?.winner, views?.phase, views);
      applyView(views);
    };
    const onPlayerView = (view) => applyView(view);
    const onJoined = ({ slot, automated, serverMode }) => {
      if (!automated) {
        // For ranked games, set the player slot from the joined event
        console.log('[useEngineSync] Joined ranked game with slot:', slot);
        dispatch(setPlayerSlot(slot));
        return;
      }
      if (serverMode !== "authoritative") {
        console.warn(
          "Connected server does not support Rules Enforced mode. Run: npm run server",
        );
      }
    };
    const onError = ({ error }) => {
      console.error("Engine action rejected:", error);
      window.alert(`Action failed: ${error}`);
    };

    socket.on("engine_state", onBroadcast);
    socket.on("engine_state_player", onPlayerView);
    socket.on("joined", onJoined);
    socket.on("engine_error", onError);
    socket.emit("request_engine_state");

    return () => {
      socket.off("engine_state", onBroadcast);
      socket.off("engine_state_player", onPlayerView);
      socket.off("joined", onJoined);
      socket.off("engine_error", onError);
    };
  }, [isAuthoritative, applyView]);

  const sendAction = useCallback((action) => {
    const actionId = crypto.randomUUID();
    console.log('[Client] Sending engine_action:', { actionId, actionType: action?.type, socketConnected: socket.connected, socketId: socket.id });
    socket.emit("engine_action", { actionId, action });
    return actionId;
  }, []);

  return { sendAction, applyView };
}
