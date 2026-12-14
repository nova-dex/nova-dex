
import {
  createPublicClient,
  http,
  parseAbi,
  parseEther,
  formatUnits,
  isAddress,
  getAddress
} from "https://esm.sh/viem@2.21.54";

import {
  bsc,
  mainnet
} from "https://esm.sh/viem@2.21.54/chains";

// NOVA DEX — EVM NETWORKS

const BNB_ROUTER =
  "0x10ED43C718714eb63d5aA57B78B54704E256024E";

const WBNB =
  "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";

const ETH_ROUTER =
  "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D";

const WETH =
  "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";

const routerABI = parseAbi([
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)"
]);

const tokenABI = parseAbi([
  "function decimals() view returns (uint8)"
]);

const networks = {
  ethereum: {
    name: "Ethereum",
    symbol: "ETH",
    router: ETH_ROUTER,
    wrapped: WETH,
    chain: mainnet,
    rpc: "https://ethereum-rpc.publicnode.com",
    dex: "Uniswap V2",
    chainId: "0x1",
    explorer: "https://etherscan.io"
  },

  bsc: {
    name: "BNB Smart Chain",
    symbol: "BNB",
    router: BNB_ROUTER,
    wrapped: WBNB,
    chain: bsc,
    rpc: "https://bsc-dataseed.binance.org",
    dex: "PancakeSwap V2",
    chainId: "0x38",
    explorer: "https://bscscan.com"
  }
};

let currentNetwork = null;

// RENDER SWAP INTERFACE

function renderEvmSwap(networkName) {
  const root =
    document.getElementById("evm-swap-wrap");

  if (!root || !networks[networkName]) return;

  currentNetwork = networkName;

  const config = networks[networkName];

  root.innerHTML = `
    <div style="text-align:left;">

      <h3 style="color:#8585ff;text-align:center;">
        NOVA DEX — ${config.name} Swap
      </h3>

      <p style="color:#aab4ca;text-align:center;">
        ${config.dex} — ${config.symbol} to Token
      </p>

      <label style="color:#aab4ca;">
        ${config.symbol} Amount
      </label>

      <input
        id="nova-evm-amount"
        type="number"
        min="0"
        step="any"
        placeholder="0.01"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:16px;"
      >

      <label style="color:#aab4ca;">
        ${config.name} Token Contract
      </label>

      <input
        id="nova-evm-token"
        type="text"
        placeholder="Token contract address"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:14px;"
      >

      <button id="nova-evm-quote" type="button">
        Get Price Quote
      </button>

      <p id="nova-evm-result"
        style="color:#aab4ca;text-align:center;margin-top:20px;">
        Enter ${config.symbol} amount and token address.
      </p>

      <p style="color:#8290a8;font-size:12px;text-align:center;">
        READ-ONLY MODE: Price quotes only.
        No swap transaction or token approval is available yet.
      </p>

    </div>
  `;

  const amountInput =
    document.getElementById("nova-evm-amount");

  const tokenInput =
    document.getElementById("nova-evm-token");

  const quoteButton =
    document.getElementById("nova-evm-quote");

  const result =
    document.getElementById("nova-evm-result");

  quoteButton.addEventListener("click", async () => {
    try {
      const amount = amountInput.value.trim();
      const tokenText = tokenInput.value.trim();

      if (
        !amount ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) <= 0
      ) {
        result.textContent =
          `Enter a valid ${config.symbol} amount.`;
        return;
      }

      if (!isAddress(tokenText, { strict: false })) {
        result.textContent =
          "Invalid token contract address.";
        return;
      }

      const token = getAddress(tokenText);

      if (
        token.toLowerCase() ===
        config.wrapped.toLowerCase()
      ) {
        result.textContent =
          "Enter a different token address.";
        return;
      }

      quoteButton.disabled = true;
      result.textContent = "Getting live price quote...";

      const client = createPublicClient({
        chain: config.chain,
        transport: http(config.rpc)
      });

      const amountIn = parseEther(amount);

      const decimals = await client.readContract({
        address: token,
        abi: tokenABI,
        functionName: "decimals"
      });

      const amounts = await client.readContract({
        address: config.router,
        abi: routerABI,
        functionName: "getAmountsOut",
        args: [
          amountIn,
          [config.wrapped, token]
        ]
      });

      const slippageBps = 50;

      const minAmountOut =
        amounts[1] *
        BigInt(10000 - slippageBps) /
        10000n;

      result.textContent =
        "Estimated output: " +
        formatUnits(amounts[1], decimals) +
        " tokens | Minimum received (0.50% slippage): " +
        formatUnits(minAmountOut, decimals) +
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

// CHECK WALLET AND NETWORK

async function updateEvmBalance() {
  const status =
    document.getElementById("evmWalletStatus");

  const button =
    document.getElementById("connectEvmWallet");

  if (!status || !button || !currentNetwork) return;

  if (!window.ethereum) {
    button.textContent = "Connect Wallet";
    status.textContent =
      "Open NOVA DEX in MetaMask or Trust Wallet browser.";
    return;
  }

  const config = networks[currentNetwork];

  try {
    const accounts = await window.ethereum.request({
      method: "eth_accounts"
    });

    if (!accounts || accounts.length === 0) {
      button.textContent = "Connect Wallet";
      status.textContent = "Wallet not connected";
      return;
    }

    const chainId = await window.ethereum.request({
      method: "eth_chainId"
    });

    button.textContent = "Wallet Connected";

    if (chainId.toLowerCase() !== config.chainId) {
      status.textContent =
        `Please switch to ${config.name}.`;
      return;
    }

    const balanceHex = await window.ethereum.request({
      method: "eth_getBalance",
      params: [accounts[0], "latest"]
    });

    status.textContent =
      "Connected: " +
      accounts[0].slice(0, 6) +
      "..." +
      accounts[0].slice(-4) +
      " | Chain ID: " +
      chainId +
      " | " +
      config.symbol +
      " Balance: " +
      formatUnits(BigInt(balanceHex), 18) +
      " " +
      config.symbol;

  } catch (error) {
    console.error("NOVA wallet status error:", error);
    status.textContent = "Unable to read wallet status.";
  }
}

// CONNECT WALLET AND REQUEST NETWORK SWITCH

async function connectEvmWallet() {
  const status =
    document.getElementById("evmWalletStatus");

  const button =
    document.getElementById("connectEvmWallet");

  try {
    if (!window.ethereum) {
      throw new Error(
        "Wallet not found. Open NOVA DEX in your wallet browser."
      );
    }

    button.disabled = true;
    status.textContent = "Connecting wallet...";

    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts"
    });

    if (!accounts || accounts.length === 0) {
      throw new Error("No wallet account found.");
    }

    const config = networks[currentNetwork];

    if (!config) {
      throw new Error("Please select a supported network.");
    }

    let chainId = await window.ethereum.request({
      method: "eth_chainId"
    });

    if (chainId.toLowerCase() !== config.chainId) {
      status.textContent =
        `Requesting ${config.name} network switch...`;

      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{
            chainId: config.chainId
          }]
        });

      } catch (switchError) {

        if (switchError.code === 4902) {

          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
              chainId: config.chainId,
              chainName: config.name,
              nativeCurrency: {
                name: config.symbol,
                symbol: config.symbol,
                decimals: 18
              },
              rpcUrls: [config.rpc],
              blockExplorerUrls: [config.explorer]
            }]
          });

          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{
              chainId: config.chainId
            }]
          });

        } else {
          throw switchError;
        }
      }
    }

    chainId = await window.ethereum.request({
      method: "eth_chainId"
    });

    if (chainId.toLowerCase() !== config.chainId) {
      throw new Error(
        `Please switch to ${config.name} in your wallet.`
      );
    }

    await updateEvmBalance();

  } catch (error) {
    console.error("NOVA wallet connection error:", error);

    status.textContent =
      error.code === 4001
        ? "Wallet connection or network switch rejected."
        : error.message || "Wallet connection failed.";

  } finally {
    button.disabled = false;
  }
}

// INITIALIZE NOVA DEX

function initializeEvm() {
  const networkSelect =
    document.getElementById("networkSelect");

  const connectButton =
    document.getElementById("connectEvmWallet");

  if (!networkSelect || !connectButton) return;

  networkSelect.addEventListener("change", () => {
    if (networks[networkSelect.value]) {
      renderEvmSwap(networkSelect.value);
      updateEvmBalance();
    }
  });

  connectButton.addEventListener(
    "click",
    connectEvmWallet
  );

  if (networks[networkSelect.value]) {
    renderEvmSwap(networkSelect.value);
    updateEvmBalance();
  }

  if (window.ethereum && window.ethereum.on) {

    window.ethereum.on("accountsChanged", () => {
      updateEvmBalance();
    });

    window.ethereum.on("chainChanged", () => {
      updateEvmBalance();
    });
  }
}

window.addEventListener("load", initializeEvm);
