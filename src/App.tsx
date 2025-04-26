import { useEffect } from "react";
import { Provider } from "react-redux";
import { store } from "./store/index.ts";
import { startRuntime } from "./game/runtime.ts";
import GamePage from "./pages/GamePage.tsx";
export default function App() {
  useEffect(() => {
    return startRuntime(store);
  }, []);
  return (
    <Provider store={store}>
      <GamePage />
    </Provider>
  );
}
