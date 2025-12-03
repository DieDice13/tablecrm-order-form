import { useState } from "react";
import TokenForm from "./components/TokenForm";
import OrderForm from "./components/OrderForm";

function App() {
  const [token, setToken] = useState(
    localStorage.getItem("tablecrm_token") || ""
  );

  return (
    <div>
      {token ? <OrderForm token={token} /> : <TokenForm onSave={setToken} />}
    </div>
  );
}

export default App;
