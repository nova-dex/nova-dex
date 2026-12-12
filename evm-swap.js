
import {
  createPublicClient,
  http,
  parseAbi,
  parseEther,
  formatUnits,
  isAddress,
  getAddress
} from "viem";

import { bsc } from "viem/chains";

const ROUTER = "0x10ED43C718714eb63d5aA57B78B54704E256024E";
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";

const publicClient = createPublicClient({
  chain: bsc,
  transport: http("https://bsc-dataseed.binance.org")
});

const routerABI = parseAbi([
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)"
]);

const tokenABI = parseAbi([
  "function decimals() view returns (uint8)"
]);

function initEvmSwap() {
  const root = document.getElementById("evm-swap-wrap");
  if (!root) return;

  root.innerHTML = `
    <div style="text-align:left;">
      <h3 style="color:#8585ff;text-align:center;">
        NOVA DEX — BNB Swap
      </h3>

      <p style="color:#aab4ca;text-align:center;">
        PancakeSwap V2 — BNB to BSC Token
      </p>

      <label style="color:#aab4ca;">BNB Amount</label>
      <input id="nova-bnb-amount" type="number"
        min="0" step="any" placeholder="0.01"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:16px;">

      <label style="color:#aab4ca;">BSC Token Contract</label>
      <input id="nova-token-address" type="text"
        placeholder="Token contract address"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:14px;">

      <button id="nova-get-quote" type="button">
        Get Price Quote
      </button>

      <p id="nova-quote-result"
        style="color:#aab4ca;text-align:center;margin-top:20px;">
        Enter an amount and token address.
      </p>

      <p style="color:#8290a8;font-size:12px;text-align:center;">
        READ-ONLY MODE: Price quotes only.
        No swap transaction, token approval or transfer is available.
      </p>
    </div>
  `;

  const amountInput = document.getElementById("nova-bnb-amount");
  const tokenInput = document.getElementById("nova-token-address");
  const quoteButton = document.getElementById("nova-get-quote");
  const result = document.getElementById("nova-quote-result");

  quoteButton.addEventListener("click", async () => {
    try {
      const amount = amountInput.value.trim();
      const tokenText = tokenInput.value.trim();

      if (
        !amount ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) <= 0
      ) {
        result.textContent = "Enter a valid BNB amount.";
        return;
      }

      if (!isAddress(tokenText, { strict: false })) {
        result.textContent = "Invalid token contract address.";
        return;
      }

      const token = getAddress(tokenText);

      if (token.toLowerCase() === WBNB.toLowerCase()) {
        result.textContent = "Enter a token other than WBNB.";
        return;
      }

      quoteButton.disabled = true;
      result.textContent = "Getting live PancakeSwap quote...";

      const amountIn = parseEther(amount);

      const decimals = await publicClient.readContract({
        address: token,
        abi: tokenABI,
        functionName: "decimals"
      });

      const amounts = await publicClient.readContract({
        address: ROUTER,
        abi: routerABI,
        functionName: "getAmountsOut",
        args: [amountIn, [WBNB, token]]
      });

      result.textContent =
        "Estimated output: " +
        formatUnits(amounts[1], decimals) +
        " tokens";

    } catch (error) {
      console.error("NOVA quote error:", error);
      result.textContent =
        "Quote unavailable. Check the token address or try again.";
    } finally {
      quoteButton.disabled = false;
    }
  });
}

async function showBnbBalance() {
  const status = document.getElementById("evmWalletStatus");

  if (!window.ethereum || !status) return;

  try {
    const accounts = await window.ethereum.request({
      method: "eth_accounts"
    });

    if (!accounts.length) return;

    const balanceHex = await window.ethereum.request({
      method: "eth_getBalance",
      params: [accounts[0], "latest"]
    });

    const balance = formatUnits(BigInt(balanceHex), 18);

    status.textContent =
      "Connected: " +
      accounts[0].slice(0, 6) +
      "..." +
      accounts[0].slice(-4) +
      " | BNB Balance: " +
      balance +
      " BNB";

  } catch (error) {
    console.error("BNB balance error:", error);
    status.textContent = "BNB balance could not be loaded.";
  }
}

initEvmSwap();
showBnbBalance();

const connectButton = document.getElementById("connectEvmWallet");

if (connectButton) {
  connectButton.addEventListener("click", () => {
    setTimeout(showBnbBalance, 1000);
  });
}

if (window.ethereum && window.ethereum.on) {
  window.ethereum.on("accountsChanged", showBnbBalance);
  window.ethereum.on("chainChanged", showBnbBalance);
}
