
import { createAppKit } from "@reown/appkit";
import { EthersAdapter } from "@reown/appkit-adapter-ethers";
import { mainnet, bsc } from "@reown/appkit/networks";

const projectId = "4e4bd46c822810b8df1720165d46d4a7";

const metadata = {
  name: "NOVA DEX",
  description: "Non-custodial decentralized exchange",
  url: "https://nova-dex.github.io/nova-dex/",
  icons: [
    "https://nova-dex.github.io/nova-dex/favicon.ico"
  ]
};

const ethersAdapter = new EthersAdapter();

export const appKit = createAppKit({
  adapters: [ethersAdapter],
  networks: [mainnet, bsc],
  defaultNetwork: bsc,
  projectId,
  metadata,
  features: {
    analytics: false,
    email: false,
    socials: false,
    swaps: false,
    onramp: false
  }
});
