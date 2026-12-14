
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
} from "https://esm.sh/viem@2.21.54";

const networks = {
  ethereum: {
    name: "Ethereum",
    symbol: "ETH",
    router: ETH_ROUTER,
    wrapped: WETH,
    chain: mainnet,
    rpc: "https://ethereum-rpc.publicnode.com",
    dex: "Uniswap V2"
  },
  bsc: {
    name: "BNB Smart Chain",
    symbol: "BNB",
    router: BNB_ROUTER,
    wrapped: WBNB,
    chain: bsc,
    rpc: "https://bsc-dataseed.binance.org",
    dex: "PancakeSwap V2"
  }
};

// BNB / PancakeSwap V2
const BNB_ROUTER = "0x10ED43C718714eb63d5aA57B78B54704E256024E";
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";

// Ethereum / Uniswap V2
const ETH_ROUTER = "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D";
const WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";



const routerABI = parseAbi([
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
  "function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable",
  "function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) ",
  "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)"
]);



const tokenABI = parseAbi([
  "function decimals() view returns (uint8)",
  "function balanceOf(address owner) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)"
]);
const networks = {
  ethereum: {
    name: "Ethereum",
    symbol: "ETH",
    router: ETH_ROUTER,
    wrapped: WETH,
    chain: mainnet,
    rpc: "https://ethereum-rpc.publicnode.com",
    dex: "Uniswap V2"
  },
   bsc: {
    name: "BNB Smart Chain",
    symbol: "BNB",
    router: BNB_ROUTER,
    wrapped: WBNB,
    chain: bsc,
    rpc: "https://bsc-dataseed.binance.org",
    dex: "PancakeSwap V2"
  },
  bscTestnet: {
    name: "BNB Smart Chain Testnet",
    symbol: "tBNB",
    router: "0x9Ac64Cc6e4415144C455BD8E4837Fea55603e5c3",
    wrapped: "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd",
    chain: bscTestnet,
    rpc: "https://bsc-testnet-rpc.publicnode.com",
    dex: "PancakeSwap V2 Testnet"
  }
};
let currentNetwork = null;

async function getWalletContext(config) {
  if (!window.ethereum) {
    throw new Error("MetaMask or compatible wallet not found.");
  }

  const accounts = await window.ethereum.request({
    method: "eth_requestAccounts"
  });

  if (!accounts || accounts.length === 0) {
    throw new Error("Wallet connection required.");
  }

  const chainId = await window.ethereum.request({
    method: "eth_chainId"
  });

  if (Number(chainId) !== config.chain.id) {
    throw new Error("Please switch to " + config.name);
  }

  const account = getAddress(accounts[0]);

  const walletClient = createWalletClient({
    account,
    chain: config.chain,
    transport: custom(window.ethereum)
  });

  return {
    walletClient,
    account
  };
}

function renderEvmSwap(networkName) {
  const root = document.getElementById("evm-swap-wrap");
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

      <input id="nova-evm-amount"
        type="number"
        min="0"
        step="any"
        placeholder="0.01"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:16px;">

      <label style="color:#aab4ca;">
        ${config.name} Token Contract
      </label>

      <input id="nova-evm-token"
        type="text"
        placeholder="Token contract address"
        style="width:100%;padding:14px;margin:8px 0 18px;
        border-radius:10px;background:#1c2940;color:white;
        border:1px solid #283651;font-size:14px;">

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

  const amountInput = document.getElementById("nova-evm-amount");
  const slippageBps = 50; // 0.50% slippage protection
  const tokenInput = document.getElementById("nova-evm-token");
  const quoteButton = document.getElementById("nova-evm-quote");
  const result = document.getElementById("nova-evm-result");

  quoteButton.addEventListener("click", async () => {
    try {
      const amount = amountInput.value.trim();
      const tokenText = tokenInput.value.trim();

      if (
        !amount ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) <= 0
      ) {
        result.textContent = `Enter a valid ${config.symbol} amount.`;
        return;
      }

      if (!isAddress(tokenText, { strict: false })) {
        result.textContent = "Invalid token contract address.";
        return;
      }

      const token = getAddress(tokenText);

      if (token.toLowerCase() === config.wrapped.toLowerCase()) {
        result.textContent = "Enter a different token address.";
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
        args: [amountIn, [config.wrapped, token]]
      });
const minAmountOut =
  amounts[1] * BigInt(10000 - slippageBps) / 10000n;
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


function updateEvmBalance() {
  const status = document.getElementById("evmWalletStatus");
  const button = document.getElementById("connectEvmWallet");

  if (!status || !button || !currentNetwork) return;

  if (!window.ethereum) {
    button.textContent = "Connect Wallet";
    return;
  }

  const config = networks[currentNetwork];

  window.ethereum.request({
    method: "eth_accounts"
  }).then(async accounts => {

    if (!accounts || accounts.length === 0) {
      button.textContent = "Connect Wallet";
      status.textContent = "Wallet not connected";
      return;
    }

    button.textContent = "Wallet Connected";

    const chainId = await window.ethereum.request({
      method: "eth_chainId"
    });

    const expectedChain = currentNetwork === "ethereum"
      ? "0x1"
      : "0x38";

    if (chainId !== expectedChain) {
      status.textContent = `Please switch to ${config.name}.`;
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
      " | " +
      config.symbol +
      " Balance: " +
      formatUnits(BigInt(balanceHex), 18) +
      " " +
      config.symbol;

  }).catch(error => {
    console.error("Wallet balance error:", error);
  });
}

const networkSelect = document.getElementById("networkSelect");

if (networkSelect) {
 networkSelect.addEventListener("change", () => {
    if (networkSelect.value === "ethereum" ||
        networkSelect.value === "bsc" ||
        networkSelect.value === "bscTestnet") {
      renderEvmSwap(networkSelect.value);
      updateEvmBalance();
    }
  });
  if (networkSelect.value === "ethereum" ||
    networkSelect.value === "bsc" ||
    networkSelect.value === "bscTestnet") {
  renderEvmSwap(networkSelect.value);
}
}


const connectButton = document.getElementById("connectEvmWallet");

if (connectButton) {
  connectButton.addEventListener("click", async () => {
    const status = document.getElementById("evmWalletStatus");

    try {
      if (!window.ethereum) {
        throw new Error("MetaMask not found.");
      }

      await window.ethereum.request({
        method: "eth_requestAccounts"
      });

      await updateEvmBalance();

    } catch (error) {
      console.error("Wallet connection error:", error);

      if (status) {
        status.textContent =
          error.code === 4001
            ? "Wallet connection rejected."
            : "Wallet connection failed. Try again.";
      }
    }
  });
}


if (window.ethereum && window.ethereum.on) {
  window.ethereum.on("accountsChanged", updateEvmBalance);
  window.ethereum.on("chainChanged", updateEvmBalance);
}
