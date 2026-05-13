"use client";

import { useRef, useState, type ReactElement } from "react";
import { Box, Stack, Tab, Tabs, Typography } from "@mui/material";
import { ConnectButton, useActiveAccount } from "thirdweb/react";
import theme from "@/theme/theme";
import { client, chain } from "@/lib/thirdweb";
import { wallets } from "@/lib/wallets";
import SwapWidget from "./purchaseUrano/SwapWidget";
import BuyWithCardWidget from "./purchaseUrano/BuyWithCardWidget";

const tabSx = {
  color: "rgba(255,255,255,0.5)",
  textTransform: "none" as const,
  fontWeight: 600,
  fontSize: 15,
  "&.Mui-selected": { color: "#fff" },
};

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function PurchaseUranoSection({
  title = "PURCHASE URANO",
}: Readonly<{ title?: string }>): ReactElement {
  const [tab, setTab] = useState(0);
  const account = useActiveAccount();
  const address = account?.address ?? null;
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
          fontSize: 11,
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
        maxWidth: 1180,
        mx: "auto",
        pt: { xs: 6, md: 8 },
        px: { xs: 2.5, md: 3 },
      }}
    >
      <Typography
        className="conthrax"
        sx={{
          textAlign: "center",
          fontSize: { xs: 26, md: 44 },
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          background: theme.palette.uranoGradient,
          backgroundClip: "text",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          mb: { xs: 2, md: 3 },
          px: 2,
        }}
      >
        {title}
      </Typography>

      <Box sx={{ maxWidth: 460, mx: "auto", mb: { xs: 2, md: 3 } }}>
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
            minHeight: 40,
            "& .MuiTabs-flexContainer": { gap: 1 },
          }}
        >
          <Tab label="Swap" sx={tabSx} />
          <Tab label={cardTabLabel} sx={tabSx} />
        </Tabs>
      </Box>

      {tab === 0 ? <SwapWidget /> : <BuyWithCardWidget />}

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
