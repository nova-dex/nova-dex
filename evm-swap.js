
import {
  createPublicClient,
  createWalletClient,
  custom,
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

const SLIPPAGE_BPS = 100; // %1
const GAS_RESERVE = parseEther("0.0005");

const publicClient = createPublicClient({
  chain: bsc,
  transport: http("https://bsc-dataseed.binance.org")
});

const routerABI = parseAbi([
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
  "function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable"
]);

const tokenABI = parseAbi([
  "function decimals() view returns (uint8)"
]);

let latestQuote = null;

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

      <p id="nova-swap-info"
        style="color:#aab4ca;font-size:12px;text-align:center;">
        Slippage limit: 1%. Gas fee is additional.
      </p>

      <button id="nova-execute-swap" type="button"
        style="display:none;width:100%;padding:14px;
        border:0;border-radius:10px;background:#7770ff;
        color:white;font-size:16px;font-weight:bold;">
        Swap BNB
      </button>

      <p style="color:#8290a8;font-size:12px;text-align:center;">
        A transaction is requested only after you press Swap BNB
        and approve it in your wallet.
      </p>
    </div>
  `;

  const amountInput = document.getElementById("nova-bnb-amount");
  const tokenInput = document.getElementById("nova-token-address");
  const quoteButton = document.getElementById("nova-get-quote");
  const swapButton = document.getElementById("nova-execute-swap");
  const result = document.getElementById("nova-quote-result");

  quoteButton.addEventListener("click", async () => {
    latestQuote = null;
    swapButton.style.display = "none";

    try {
      const amount = amountInput.value.trim();
      const tokenText = tokenInput.value.trim();

      if (!amount || !Number.isFinite(Number(amount)) ||
          Number(amount) <= 0) {
        result.textContent = "Enter a valid BNB amount.";
        return;
      }

      if (!isAddress(tokenText, { strict: false })) {
        result.textContent = "Invalid token contract address.";
        return;
      }

      const token = getAddress(tokenText);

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

      latestQuote = { amountIn, token, decimals };

      result.textContent =
        "Estimated output: " +
        formatUnits(amounts[1], decimals) +
        " tokens";

      swapButton.style.display = "block";

    } catch (error) {
      console.error(error);
      result.textContent =
        "Quote unavailable. Check the token address.";
    } finally {
      quoteButton.disabled = false;
    }
  });

  swapButton.addEventListener("click", async () => {
    if (!latestQuote) {
      result.textContent = "Get a fresh quote first.";
      return;
    }

    try {
      swapButton.disabled = true;
      result.textContent = "Checking wallet and network...";

      if (!window.ethereum) {
        throw new Error("Open NOVA DEX inside your wallet browser.");
      }

      const walletClient = createWalletClient({
        chain: bsc,
        transport: custom(window.ethereum)
      });

      const accounts = await walletClient.getAddresses();

      if (!accounts.length) {
        throw new Error("Connect your wallet first.");
      }

      const account = accounts[0];
      const chainId = await walletClient.getChainId();

      if (chainId !== 56) {
        throw new Error("Please select BNB Smart Chain.");
      }

      const balance = await publicClient.getBalance({
        address: account
      });

      if (balance < latestQuote.amountIn + GAS_RESERVE) {
        throw new Error(
          "Insufficient BNB for the amount and gas reserve."
        );
      }

      result.textContent = "Refreshing price quote...";

      const freshAmounts = await publicClient.readContract({
        address: ROUTER,
        abi: routerABI,
        functionName: "getAmountsOut",
        args: [
          latestQuote.amountIn,
          [WBNB, latestQuote.token]
        ]
      });

      const minOut =
        freshAmounts[1] *
        BigInt(10000 - SLIPPAGE_BPS) /
        10000n;

      const deadline = BigInt(
        Math.floor(Date.now() / 1000) + 1200
      );

      const confirmed = window.confirm(
        "You are about to swap BNB for the selected token. " +
        "Slippage limit: 1%. Continue to wallet confirmation?"
      );

      if (!confirmed) {
        result.textContent = "Swap cancelled.";
        return;
      }

      result.textContent = "Waiting for wallet approval...";

      const hash = await walletClient.writeContract({
        account,
        chain: bsc,
        address: ROUTER,
        abi: routerABI,
        functionName:
          "swapExactETHForTokensSupportingFeeOnTransferTokens",
        args: [
          minOut,
          [WBNB, latestQuote.token],
          account,
          deadline
        ],
        value: latestQuote.amountIn
      });

      result.textContent =
        "Transaction submitted: " + hash;

      const receipt = await publicClient.waitForTransactionReceipt({
        hash
      });

      if (receipt.status !== "success") {
        throw new Error("Transaction failed on the blockchain.");
      }

      result.textContent =
        "Swap successful! Transaction: " + hash;

      latestQuote = null;
      swapButton.style.display = "none";

      showBnbBalance();

    } catch (error) {
      console.error("NOVA swap error:", error);
      result.textContent =
        error.shortMessage || error.message || "Swap failed.";
    } finally {
      swapButton.disabled = false;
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
// NOVA DEX - Temporary swap safety lock
const swapSafetyLock = document.getElementById("nova-execute-swap");

if (swapSafetyLock) {
  swapSafetyLock.disabled = true;
  swapSafetyLock.style.display = "none";
}
