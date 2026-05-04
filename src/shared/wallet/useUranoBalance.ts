'use client';

import { useCallback, useEffect, useState } from 'react';
import { Contract, JsonRpcProvider, formatUnits } from 'ethers';
import { ERC20_ABI, ROUTER_ABI, TOKEN_ADDRESS, TOKEN_DECIMALS, USDC_ADDRESS, USDC_DECIMALS, V2_ROUTER_ADDRESS } from '@/shared/constants';

const ARBITRUM_RPC = 'https://arb1.arbitrum.io/rpc';

export function useUranoBalance(address: string | null): { balanceInUsdc: number; loading: boolean; refetch: () => void } {
  const [balanceInUsdc, setBalanceInUsdc] = useState(0);
  const [loading, setLoading] = useState(false);
  const [trigger, setTrigger] = useState(0);

  const refetch = useCallback(() => setTrigger((t) => t + 1), []);

  useEffect(() => {
    if (!address) {
      setBalanceInUsdc(0);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    const fetchOnce = async (): Promise<boolean> => {
      try {
        const provider = new JsonRpcProvider(ARBITRUM_RPC);
        const token = new Contract(TOKEN_ADDRESS, ERC20_ABI, provider);
        const raw = await (token.balanceOf as (addr: string) => Promise<bigint>)(address);

        if (raw === 0n) {
          if (!cancelled) setBalanceInUsdc(0);
          return true;
        }

        const router = new Contract(V2_ROUTER_ADDRESS, ROUTER_ABI, provider);
        const path = [TOKEN_ADDRESS, USDC_ADDRESS];
        const amounts = await (router.getAmountsOut as (amountIn: bigint, path: string[]) => Promise<bigint[]>)(raw, path);
        const usdcValue = parseFloat(formatUnits(amounts[1]!, USDC_DECIMALS));

        if (!cancelled) setBalanceInUsdc(usdcValue);
        return true;
      } catch {
        return false;
      }
    };

    void (async () => {
      const ok = await fetchOnce();
      // Retry once after a delay if the first attempt failed (e.g. RPC hiccup on page load)
      if (!ok && !cancelled) {
        await new Promise((r) => setTimeout(r, 1200));
        if (!cancelled) {
          const retryOk = await fetchOnce();
          if (!retryOk && !cancelled) setBalanceInUsdc(0);
        }
      }
      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [address, trigger]);

  // Refetch when tab regains focus (handles stale balance after background switches)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && address) refetch();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [address, refetch]);

  return { balanceInUsdc, loading, refetch };
}
