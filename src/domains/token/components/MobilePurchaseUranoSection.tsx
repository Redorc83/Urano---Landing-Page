"use client";

import { useRef, useState } from "react";
import { Box, Stack, Tab, Tabs, Typography } from "@mui/material";
import { ConnectButton } from "thirdweb/react";
import { useActiveAccount } from "thirdweb/react";

import theme from "@/theme/theme";
import { client, chain } from "@/lib/thirdweb";
import { wallets } from "@/lib/wallets";
import { useUranoBalance } from "@/shared/wallet";
import SwapWidget from "@/components/sections/purchaseUrano/SwapWidget";
import BuyWithCardWidget from "@/components/sections/purchaseUrano/BuyWithCardWidget";
import WalletReferralCard from "./WalletReferralCard";

const tabSx = {
  color: "rgba(255,255,255,0.5)",
  textTransform: "none" as const,
  fontWeight: 600,
  fontSize: 14,
  "&.Mui-selected": { color: "#fff" },
};

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function MobilePurchaseUranoSection() {
  const [tab, setTab] = useState(0);
  const account = useActiveAccount();
  const address = account?.address ?? null;
  const { balanceInUsdc } = useUranoBalance(address);
  const hasUrano = balanceInUsdc >= 200;

  const walletBtnRef = useRef<HTMLDivElement>(null);

  const openWalletDetails = () => {
    const btn = walletBtnRef.current?.querySelector("button");
    btn?.click();
  };

  const cardTabLabel = address ? (
    <Stack direction="row" alignItems="center" gap={0.75}>
      <span>Buy with Card</span>
      <Box
        component="span"
        onClick={(e) => {
          e.stopPropagation();
          openWalletDetails();
        }}
        sx={{
          fontSize: 10,
          fontFamily: "monospace",
          color: "#6DE7C2",
          background: "rgba(109,231,194,0.1)",
          border: "1px solid rgba(109,231,194,0.3)",
          borderRadius: 999,
          px: 0.75,
          py: 0.15,
          cursor: "pointer",
          "&:hover": {
            background: "rgba(109,231,194,0.2)",
            borderColor: "rgba(109,231,194,0.5)",
          },
        }}
      >
        {truncateAddress(address)}
      </Box>
    </Stack>
  ) : (
    "Buy with Card"
  );

  return (
    <Box
      component="section"
      id="purchase-urano"
      sx={{
        width: "100%",
        pt: 6,
        px: 2.5,
        scrollMarginTop: 80,
      }}
    >
      <Typography
        className="conthrax"
        sx={{
          textAlign: "center",
          fontSize: 26,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          background: theme.palette.uranoGradient,
          backgroundClip: "text",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          mb: 2,
          px: 2,
        }}
      >
        Purchase Urano
      </Typography>

      <Stack gap={2} alignItems="stretch">
        <Box width="100%">
          <Tabs
            value={tab}
            onChange={(_, v: number) => setTab(v)}
            centered
            TabIndicatorProps={{
              sx: {
                background: "linear-gradient(90deg, #5EBBC3, #6DE7C2)",
                height: 3,
                borderRadius: 2,
              },
            }}
            sx={{
              minHeight: 36,
              mb: 2,
              "& .MuiTabs-flexContainer": { gap: 1 },
            }}
          >
            <Tab label="Swap" sx={tabSx} />
            <Tab label={cardTabLabel} sx={tabSx} />
          </Tabs>

          {tab === 0 ? <SwapWidget /> : <BuyWithCardWidget />}
        </Box>

        {hasUrano && address && (
          <Box width="100%">
            <WalletReferralCard address={address} />
          </Box>
        )}
      </Stack>

      {/* Hidden ConnectButton used to open the wallet details modal */}
      <Box ref={walletBtnRef} sx={{ position: "absolute", opacity: 0, pointerEvents: "none", height: 0, overflow: "hidden" }}>
        <ConnectButton
          client={client}
          chain={chain}
          wallets={wallets}
          accountAbstraction={{ chain, sponsorGas: true }}
          connectModal={{
            size: "compact",
            title: "Connect to Urano",
            showThirdwebBranding: false,
          }}
          theme="dark"
        />
      </Box>
    </Box>
  );
}
