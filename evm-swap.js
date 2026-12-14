
import {
  createPublicClient,
  http,
  parseAbi,
  parseEther,
  formatUnits,
  isAddress,
  getAddress,
  zeroAddress
} from "https://esm.sh/viem@2.21.54";

import {
  bsc,
  bscTestnet,
  mainnet
} from "https://esm.sh/viem@2.21.54/chains";

// =====================================
// NOVA DEX — EVM NETWORK CONFIGURATION
// =====================================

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
    explorer: "https://etherscan.io",
    quoteEnabled: true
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
    explorer: "https://bscscan.com",
    quoteEnabled: true
  },

  bscTestnet: {
    name: "BNB Smart Chain Testnet",
    symbol: "tBNB",
    router: null,
    wrapped: null,
    chain: bscTestnet,
    rpc: "https://bsc-testnet-rpc.publicnode.com",
    dex: "Testnet — Wallet Connection Only",
    chainId: "0x61",
    explorer: "https://testnet.bscscan.com",
    quoteEnabled: false
  }
};

let currentNetwork = null;

// =====================================
// PUBLIC CLIENT
// =====================================

function createNetworkClient(config) {
  return createPublicClient({
    chain: config.chain,
    transport: http(config.rpc)
  });
}

// =====================================
// RENDER SWAP INTERFACE
// =====================================

function renderEvmSwap(networkName) {
  const root = document.getElementById("evm-swap-wrap");

  if (!root || !networks[networkName]) return;

  currentNetwork = networkName;

  const config = networks[networkName];

  // TESTNET: WALLET CONNECTION ONLY

  if (!config.quoteEnabled) {
    root.innerHTML = `
      <div style="text-align:left;">

        <h3 style="color:#8585ff;text-align:center;">
          NOVA DEX — ${config.name}
        </h3>

        <p style="color:#aab4ca;text-align:center;">
          Test Network — Wallet Connection
        </p>

        <div style="
          background:#18263c;
          border:1px solid #344765;
          border-radius:12px;
          padding:16px;
          margin-top:18px;
          text-align:center;
        ">
          <h3 style="color:#f0c674;">
            TEST MODE
          </h3>

          <p style="color:#d0d8e8;font-size:14px;">
            This is a test network. No real funds are used.
          </p>

          <p style="color:#aab4ca;font-size:13px;">
            Network: BNB Smart Chain Testnet
          </p>

          <p style="color:#aab4ca;font-size:13px;">
            Chain ID: 97
          </p>

          <p style="color:#aab4ca;font-size:13px;">
            Native token: tBNB
          </p>

          <p style="color:#aab4ca;font-size:13px;">
            Wallet connection and test balance checks are enabled.
          </p>
        </div>

        <p style="
          color:#8290a8;
          font-size:12px;
          text-align:center;
          margin-top:18px;
        ">
          TESTNET MODE: Price quotes and swap transactions
          are disabled until the testnet DEX router and
          liquidity are verified.
        </p>

        <p style="text-align:center;">
          <a
            href="${config.explorer}"
            target="_blank"
            rel="noopener noreferrer"
            style="color:#8585ff;"
          >
            Open Testnet Explorer
          </a>
        </p>

      </div>
    `;

    return;
  }

  // MAINNET INTERFACE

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
        autocomplete="off"
        spellcheck="false"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:14px;"
      >

      <button id="nova-evm-quote" type="button">
        Get Price Quote
      </button>

      <p id="nova-evm-result"
        style="color:#aab4ca;text-align:center;margin-top:20px;
        overflow-wrap:anywhere;">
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
    const selectedNetwork = currentNetwork;
    const selectedConfig = networks[selectedNetwork];

    try {
      const amount = amountInput.value.trim();
      const tokenText = tokenInput.value.trim();

      if (!amount || !/^\d+(\.\d{1,18})?$/.test(amount)) {
        result.textContent =
          "Enter a valid amount with up to 18 decimal places.";
        return;
      }

      if (Number(amount) <= 0) {
        result.textContent =
          "Amount must be greater than zero.";
        return;
      }

      if (!isAddress(tokenText, { strict: false })) {
        result.textContent =
          "Invalid token contract address.";
        return;
      }

      const token = getAddress(tokenText);

      if (
        token.toLowerCase() === zeroAddress.toLowerCase() ||
        token.toLowerCase() === selectedConfig.wrapped.toLowerCase()
      ) {
        result.textContent =
          "Enter a valid token address different from the zero address and wrapped native token.";
        return;
      }

      const amountIn = parseEther(amount);

      if (amountIn <= 0n) {
        result.textContent =
          "Amount must be greater than zero.";
        return;
      }

      quoteButton.disabled = true;

      result.textContent =
        "Checking token contract and liquidity...";

      const client = createNetworkClient(selectedConfig);

      // CHECK TOKEN CONTRACT CODE

      const bytecode = await client.getBytecode({
        address: token
      });

      if (!bytecode || bytecode === "0x") {
        throw new Error(
          "No smart contract found at this token address."
        );
      }

      // READ TOKEN DECIMALS

      const decimals = await client.readContract({
        address: token,
        abi: tokenABI,
        functionName: "decimals"
      });

      const decimalCount = Number(decimals);

      if (
        !Number.isInteger(decimalCount) ||
        decimalCount < 0 ||
        decimalCount > 36
      ) {
        throw new Error(
          "Token decimals are invalid or unsupported."
        );
      }

      if (currentNetwork !== selectedNetwork) {
        throw new Error(
          "Network changed. Please request a new quote."
        );
      }

      result.textContent =
        "Checking " + selectedConfig.dex + " price...";

      // READ-ONLY DEX QUOTE

      const amounts = await client.readContract({
        address: selectedConfig.router,
        abi: routerABI,
        functionName: "getAmountsOut",
        args: [
          amountIn,
          [selectedConfig.wrapped, token]
        ]
      });

      if (
        !amounts ||
        amounts.length !== 2 ||
        amounts[1] <= 0n
      ) {
        throw new Error(
          "No usable swap quote was returned."
        );
      }

      const slippageBps = 50n;

      const minAmountOut =
        amounts[1] *
        (10000n - slippageBps) /
        10000n;

      if (currentNetwork !== selectedNetwork) {
        throw new Error(
          "Network changed. Please request a new quote."
        );
      }

      result.textContent =
        "Network: " + selectedConfig.name +
        " | Estimated output: " +
        formatUnits(amounts[1], decimalCount) +
        " tokens | Minimum received (0.50% slippage): " +
        formatUnits(minAmountOut, decimalCount) +
        " tokens | Contract code found.";

    } catch (error) {
      console.error("NOVA quote error:", error);

      result.textContent =
        error.message ||
        "Quote unavailable. Check the token address or try again.";

    } finally {
      quoteButton.disabled = false;
    }
  });
}

// =====================================
// CHECK WALLET AND NETWORK
// =====================================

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

// =====================================
// CONNECT WALLET AND SWITCH NETWORK
// =====================================

async function connectEvmWallet() {
  const status =
    document.getElementById("evmWalletStatus");

  const button =
    document.getElementById("connectEvmWallet");

  if (!status || !button) return;

  try {
    if (!window.ethereum) {
      throw new Error(
        "Wallet not found. Open NOVA DEX in your wallet browser."
      );
    }

    if (!currentNetwork || !networks[currentNetwork]) {
      throw new Error(
        "Please select a supported network."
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

// =====================================
// INITIALIZE NOVA DEX
// =====================================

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
