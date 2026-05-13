"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  InputBase,
  Stack,
  Typography,
} from "@mui/material";
import { PayEmbed } from "thirdweb/react";
import {
  useActiveAccount,
  useConnectModal,
  useSendTransaction,
  useSwitchActiveWalletChain,
  useActiveWalletChain,
  useWalletBalance,
} from "thirdweb/react";
import { prepareContractCall, readContract } from "thirdweb";
import { formatUnits } from "viem";
import { client, chain } from "@/lib/thirdweb";
import { wallets } from "@/lib/wallets";
import { env } from "@/env";
import {
  ETH_DECIMALS,
  ETH_GAS_BUFFER_WEI,
  URANO_DECIMALS,
  ethPath,
  v2RouterContract,
} from "@/lib/contracts";

type Step = "buy" | "swap";

const ctaSx = {
  py: 1.5,
  borderRadius: 2,
  textTransform: "none" as const,
  fontWeight: 700,
  fontSize: 16,
  color: "#0c1b1e",
  background: "linear-gradient(90deg, #5EBBC3 0%, #6DE7C2 100%)",
  "&:hover": {
    background: "linear-gradient(90deg, #5EBBC3 0%, #6DE7C2 100%)",
    filter: "brightness(1.05)",
  },
  "&.Mui-disabled": {
    background: "rgba(255,255,255,0.08)",
    color: "rgba(255,255,255,0.4)",
  },
};

export default function BuyWithCardWidget() {
  const [step, setStep] = useState<Step>("buy");

  const account = useActiveAccount();
  const activeChain = useActiveWalletChain();
  const switchChain = useSwitchActiveWalletChain();
  const isWrongChain = !!account && activeChain?.id !== chain.id;

  const handleBuySuccess = useCallback(() => {
    setStep("swap");
  }, []);

  return step === "buy" ? (
    <BuyEthStep onComplete={handleBuySuccess} />
  ) : (
    <SwapToUranoStep
      onBack={() => setStep("buy")}
      isWrongChain={isWrongChain}
      onSwitchChain={() => switchChain(chain)}
    />
  );
}

function useEthPrice() {
  const [price, setPrice] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function fetch_() {
      try {
        const res = await fetch(
          "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
        );
        const data = (await res.json()) as { ethereum?: { usd?: number } };
        if (!cancelled && data.ethereum?.usd) setPrice(data.ethereum.usd);
      } catch {
        /* keep null */
      }
    }
    void fetch_();
    return () => {
      cancelled = true;
    };
  }, []);
  return price;
}

function BuyEthStep({ onComplete }: { onComplete: () => void }) {
  const account = useActiveAccount();
  const { connect, isConnecting } = useConnectModal();
  const ethPrice = useEthPrice();

  const [usdAmount, setUsdAmount] = useState("20");
  const [showPayEmbed, setShowPayEmbed] = useState(false);

  const handleUsdChange = (raw: string) => {
    if (raw === "") {
      setUsdAmount("");
      return;
    }
    if (!/^\d*\.?\d{0,2}$/.test(raw)) return;
    setUsdAmount(raw);
  };

  const usdNum = parseFloat(usdAmount) || 0;
  const ethAmount = ethPrice && usdNum > 0 ? usdNum / ethPrice : 0;
  const ethDisplay = ethAmount > 0 ? ethAmount.toFixed(6) : "0.000000";

  // Quote URANO for the ETH amount
  const [uranoQuote, setUranoQuote] = useState<bigint | null>(null);
  const [uranoQuoting, setUranoQuoting] = useState(false);

  const [debouncedEth, setDebouncedEth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedEth(ethAmount), 300);
    return () => clearTimeout(t);
  }, [ethAmount]);

  useEffect(() => {
    if (debouncedEth <= 0) {
      setUranoQuote(null);
      return;
    }
    let cancelled = false;
    setUranoQuoting(true);
    const weiStr = BigInt(Math.floor(debouncedEth * 1e18));
    void (async () => {
      try {
        const amounts = await readContract({
          contract: v2RouterContract,
          method: "getAmountsOut",
          params: [weiStr, ethPath()],
        });
        if (!cancelled) setUranoQuote(amounts[amounts.length - 1] ?? null);
      } catch {
        if (!cancelled) setUranoQuote(null);
      } finally {
        if (!cancelled) setUranoQuoting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedEth]);

  const uranoDisplay =
    uranoQuote === null
      ? ""
      : Number(formatUnits(uranoQuote, URANO_DECIMALS)).toFixed(4);

  // Estimated dollar value of URANO received (based on the USD input minus fees ≈ input)
  const uranoDollarDisplay = usdNum > 0 ? `~$${usdNum.toFixed(2)}` : "";

  const belowMinimum = usdNum > 0 && usdNum < 20;

  const handleConnect = () => {
    void connect({
      client,
      chain,
      wallets,
      accountAbstraction: { chain, sponsorGas: true },
      size: "compact",
      title: "Connect to Urano",
      showThirdwebBranding: false,
    });
  };

  const handleProceed = () => {
    setShowPayEmbed(true);
  };

  if (showPayEmbed) {
    return (
      <Box sx={{ width: "100%", maxWidth: 460, mx: "auto" }}>
        <Box
          sx={{
            bgcolor: "#151515",
            border: "1px solid #242424",
            borderRadius: 4,
            p: { xs: 2.5, md: 3 },
            mb: 2,
          }}
        >
          <StepIndicator current={1} />
          <Typography
            sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 1 }}
          >
            Complete your ETH purchase of{" "}
            <strong style={{ color: "#fff" }}>{ethDisplay} ETH</strong>{" "}
            (${usdNum.toFixed(2)}).
          </Typography>
          <Button
            onClick={() => setShowPayEmbed(false)}
            sx={{
              color: "rgba(255,255,255,0.5)",
              textTransform: "none",
              fontSize: 13,
              p: 0,
              minWidth: 0,
            }}
          >
            Change amount
          </Button>
        </Box>

        {!account ? (
          <Box
            sx={{
              bgcolor: "#151515",
              border: "1px solid #242424",
              borderRadius: 4,
              p: { xs: 2.5, md: 3 },
            }}
          >
            <Button
              fullWidth
              onClick={handleConnect}
              disabled={isConnecting}
              sx={ctaSx}
            >
              {isConnecting ? "Connecting..." : "Connect Wallet"}
            </Button>
          </Box>
        ) : (
          <Box sx={{ "& > div": { width: "100% !important" } }}>
            <PayEmbed
              client={client}
              payOptions={{
                mode: "fund_wallet",
                buyWithCrypto: false,
                prefillBuy: {
                  chain,
                  amount: ethDisplay,
                  allowEdits: {
                    amount: false,
                    token: false,
                    chain: false,
                  },
                },
                onPurchaseSuccess: onComplete,
              }}
              theme="dark"
            />
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 460,
        mx: "auto",
        bgcolor: "#151515",
        border: "1px solid #242424",
        borderRadius: 4,
        p: { xs: 2.5, md: 3 },
      }}
    >
      <StepIndicator current={1} />
      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 2 }}
      >
        Choose how much you want to spend. We will buy ETH and swap it to URANO.
      </Typography>

      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 0.75 }}
      >
        You spend
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          bgcolor: "#1c1c1c",
          border: belowMinimum ? "1px solid #ff6b6b" : "1px solid #242424",
          borderRadius: 2,
          px: 2,
          py: 1.25,
          mb: belowMinimum ? 0.5 : 2,
        }}
      >
        <InputBase
          fullWidth
          value={usdAmount}
          onChange={(e) => handleUsdChange(e.target.value)}
          placeholder="20"
          inputProps={{ inputMode: "decimal" }}
          sx={{
            color: "#fff",
            fontSize: 20,
            "& input::placeholder": {
              color: "rgba(255,255,255,0.35)",
              opacity: 1,
            },
          }}
        />
        <Typography
          sx={{
            color: "rgba(255,255,255,0.75)",
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          USD
        </Typography>
      </Stack>
      {belowMinimum && (
        <Typography
          sx={{ color: "#ff6b6b", fontSize: 12, mb: 2 }}
        >
          Minimum amount is $20
        </Typography>
      )}

      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 0.75 }}
      >
        You buy
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          bgcolor: "#1c1c1c",
          border: "1px solid #242424",
          borderRadius: 2,
          px: 2,
          py: 1.25,
          mb: 2,
        }}
      >
        <InputBase
          fullWidth
          readOnly
          value={ethPrice ? ethDisplay : "..."}
          sx={{
            color: "#fff",
            fontSize: 20,
          }}
        />
        <Typography
          sx={{
            color: "rgba(255,255,255,0.75)",
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          ETH
        </Typography>
      </Stack>

      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 0.75 }}
      >
        You receive (estimated)
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          bgcolor: "#1c1c1c",
          border: "1px solid #242424",
          borderRadius: 2,
          px: 2,
          py: 1.25,
          mb: 0.5,
        }}
      >
        <InputBase
          fullWidth
          readOnly
          value={uranoQuoting ? "..." : uranoDisplay}
          placeholder="0.0"
          sx={{
            color: "#fff",
            fontSize: 20,
            "& input::placeholder": {
              color: "rgba(255,255,255,0.35)",
              opacity: 1,
            },
          }}
        />
        <Typography
          sx={{
            color: "rgba(255,255,255,0.75)",
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          URANO
        </Typography>
      </Stack>
      {uranoDollarDisplay && (
        <Typography
          sx={{ color: "rgba(255,255,255,0.4)", fontSize: 12, mb: 3, pl: 0.5 }}
        >
          {uranoDollarDisplay} value
        </Typography>
      )}

      <Button
        fullWidth
        disabled={belowMinimum || usdNum === 0 || !ethPrice}
        onClick={handleProceed}
        sx={ctaSx}
      >
        {!ethPrice ? "Loading prices..." : "Continue to payment"}
      </Button>
    </Box>
  );
}

function SwapToUranoStep({
  onBack,
  isWrongChain,
  onSwitchChain,
}: {
  onBack: () => void;
  isWrongChain: boolean;
  onSwitchChain: () => void;
}) {
  const account = useActiveAccount();
  const { connect, isConnecting } = useConnectModal();
  const { mutateAsync: sendTx, isPending: txPending } = useSendTransaction();

  const [txError, setTxError] = useState<string | null>(null);
  const [txSuccess, setTxSuccess] = useState(false);

  const ethBalance = useWalletBalance({
    client,
    chain,
    address: account?.address,
  });

  const rawBalance = ethBalance.data?.value ?? 0n;
  // Reserve gas for the swap + a possible token transfer afterward (~0.002 ETH)
  const cardGasBuffer = ETH_GAS_BUFFER_WEI * 4n;
  const swapAmount = rawBalance > cardGasBuffer ? rawBalance - cardGasBuffer : 0n;

  const balanceDisplay = rawBalance
    ? Number(formatUnits(rawBalance, ETH_DECIMALS)).toFixed(6)
    : "0.000000";

  const [quotedOut, setQuotedOut] = useState<bigint | null>(null);
  const [quoting, setQuoting] = useState(false);

  const fetchQuote = useCallback(async (amount: bigint) => {
    if (amount === 0n) {
      setQuotedOut(null);
      return;
    }
    setQuoting(true);
    try {
      const amounts = await readContract({
        contract: v2RouterContract,
        method: "getAmountsOut",
        params: [amount, ethPath()],
      });
      setQuotedOut(amounts[amounts.length - 1] ?? null);
    } catch {
      setQuotedOut(null);
    } finally {
      setQuoting(false);
    }
  }, []);

  // Re-fetch quote when balance changes
  const [lastBal, setLastBal] = useState<bigint | undefined>(undefined);
  if (swapAmount !== lastBal) {
    setLastBal(swapAmount);
    if (swapAmount > 0n) {
      void fetchQuote(swapAmount);
    }
  }

  const receiveDisplay =
    quotedOut === null
      ? ""
      : Number(formatUnits(quotedOut, URANO_DECIMALS)).toFixed(4);

  const handleConnect = () => {
    void connect({
      client,
      chain,
      wallets,
      accountAbstraction: { chain, sponsorGas: true },
      size: "compact",
      title: "Connect to Urano",
      showThirdwebBranding: false,
    });
  };

  async function handleSwap() {
    if (!account || swapAmount === 0n || quotedOut === null) return;
    setTxError(null);
    setTxSuccess(false);
    const amountOutMin = (quotedOut * 9950n) / 10000n; // 0.5% slippage
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
    try {
      const tx = prepareContractCall({
        contract: v2RouterContract,
        method: "swapExactETHForTokens",
        params: [amountOutMin, ethPath(), account.address, deadline],
        value: swapAmount,
      });
      await sendTx(tx);
      setTxSuccess(true);
      await ethBalance.refetch();
    } catch (err) {
      const e = err as { shortMessage?: string; message?: string };
      setTxError(e.shortMessage ?? e.message ?? "Swap failed");
    }
  }

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 460,
        mx: "auto",
        bgcolor: "#151515",
        border: "1px solid #242424",
        borderRadius: 4,
        p: { xs: 2.5, md: 3 },
      }}
    >
      <StepIndicator current={2} />

      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 2 }}
      >
        Your ETH is ready. Swap it all to URANO now.
      </Typography>

      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 0.75 }}
      >
        Your ETH balance
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          bgcolor: "#1c1c1c",
          border: "1px solid #242424",
          borderRadius: 2,
          px: 2,
          py: 1.25,
          mb: 2,
        }}
      >
        <InputBase
          fullWidth
          readOnly
          value={ethBalance.isLoading ? "..." : balanceDisplay}
          sx={{
            color: "#fff",
            fontSize: 20,
            "& input::placeholder": {
              color: "rgba(255,255,255,0.35)",
              opacity: 1,
            },
          }}
        />
        <Typography
          sx={{
            color: "rgba(255,255,255,0.75)",
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          ETH
        </Typography>
      </Stack>

      <Typography
        sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mb: 0.75 }}
      >
        You receive (estimated)
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          bgcolor: "#1c1c1c",
          border: "1px solid #242424",
          borderRadius: 2,
          px: 2,
          py: 1.25,
          mb: 3,
        }}
      >
        <InputBase
          fullWidth
          readOnly
          value={quoting ? "..." : receiveDisplay}
          placeholder="0.0"
          sx={{
            color: "#fff",
            fontSize: 20,
            "& input::placeholder": {
              color: "rgba(255,255,255,0.35)",
              opacity: 1,
            },
          }}
        />
        <Typography
          sx={{
            color: "rgba(255,255,255,0.75)",
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          URANO
        </Typography>
      </Stack>

      {!account ? (
        <Button
          fullWidth
          onClick={handleConnect}
          disabled={isConnecting}
          sx={ctaSx}
        >
          {isConnecting ? "Connecting..." : "Connect Wallet"}
        </Button>
      ) : isWrongChain ? (
        <Button fullWidth onClick={onSwitchChain} sx={ctaSx}>
          Switch to Arbitrum
        </Button>
      ) : txSuccess ? (
        <Stack gap={1.5}>
          <Typography
            sx={{ color: "#6DE7C2", fontSize: 14, textAlign: "center" }}
          >
            Swap confirmed! You now hold URANO.
          </Typography>
          <Button
            fullWidth
            onClick={() => {
              setTxSuccess(false);
              onBack();
            }}
            sx={{ ...ctaSx, background: "rgba(255,255,255,0.08)", color: "#fff" }}
          >
            Buy more
          </Button>
        </Stack>
      ) : (
        <Button
          fullWidth
          disabled={txPending || swapAmount === 0n || quotedOut === null}
          onClick={handleSwap}
          sx={ctaSx}
        >
          {txPending ? (
            <Stack direction="row" alignItems="center" gap={1}>
              <CircularProgress size={20} sx={{ color: "#0c1b1e" }} />
              <span>Confirming...</span>
            </Stack>
          ) : (
            "Swap all ETH to URANO"
          )}
        </Button>
      )}

      {txError && (
        <Typography
          sx={{
            color: "#ff6b6b",
            fontSize: 12,
            mt: 1.5,
            textAlign: "center",
            wordBreak: "break-word",
          }}
        >
          {txError}
        </Typography>
      )}

      {!txSuccess && (
        <Button
          fullWidth
          onClick={onBack}
          sx={{
            mt: 1.5,
            color: "rgba(255,255,255,0.5)",
            textTransform: "none",
            fontSize: 13,
          }}
        >
          Back to card purchase
        </Button>
      )}
    </Box>
  );
}

function StepIndicator({ current }: { current: 1 | 2 }) {
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.5 }}>
      <Box
        sx={{
          width: 24,
          height: 24,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          fontWeight: 700,
          background:
            current === 1
              ? "linear-gradient(90deg, #5EBBC3, #6DE7C2)"
              : "rgba(255,255,255,0.1)",
          color: current === 1 ? "#0c1b1e" : "rgba(255,255,255,0.4)",
        }}
      >
        1
      </Box>
      <Box
        sx={{
          flex: 1,
          height: 2,
          background:
            current >= 2
              ? "linear-gradient(90deg, #5EBBC3, #6DE7C2)"
              : "rgba(255,255,255,0.1)",
        }}
      />
      <Box
        sx={{
          width: 24,
          height: 24,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          fontWeight: 700,
          background:
            current === 2
              ? "linear-gradient(90deg, #5EBBC3, #6DE7C2)"
              : "rgba(255,255,255,0.1)",
          color: current === 2 ? "#0c1b1e" : "rgba(255,255,255,0.4)",
        }}
      >
        2
      </Box>
    </Stack>
  );
}
