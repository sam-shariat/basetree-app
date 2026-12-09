import {
  Box,
  Button,
  HStack,
  Input,
  Stack,
  Text,
  Textarea,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { Styles } from "types";
import { capFirstLetter } from "core/utils";
import Donate from "components/Profile/Donate";
import Pay from "components/Profile/Pay";
import SelectOptionButton from "./SelectOptionButton";
import IconPicker from "./IconPicker";
import WalletInput from "./WalletInput";
import {
  DEFAULT_PAYMENT_CHAIN_ID,
  DEFAULT_PAYMENT_TOKEN,
  PAYMENT_CHAINS,
  PaymentTokenSymbol,
} from "core/lib/payments";

interface Props {
  type: string;
  title: string;
  content: string;
  setContent: any;
  styles: Styles;
  setStyles: any;
  preview?: boolean;
}

export default function ManageDonate({
  type,
  title,
  content,
  styles,
  setStyles,
  setContent,
  preview,
}: Props) {
  const defaultChainId = styles?.defaultChainId || DEFAULT_PAYMENT_CHAIN_ID;
  const defaultToken: PaymentTokenSymbol =
    styles?.defaultToken === "NATIVE" ? "NATIVE" : DEFAULT_PAYMENT_TOKEN;

  return (
    <Stack spacing={4}>
      {/* Recipient wallet override */}
      <Stack spacing={1.5}>
        <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
          Recipient EVM address (works across all chains)
        </Text>
        <WalletInput
          title="Ethereum"
          value={styles?.eth || ""}
          setValue={(addr: string) => setStyles({ ...styles, eth: addr })}
          hideTitle
        />
      </Stack>

      {/* Default Chain */}
      <Stack spacing={1.5}>
        <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
          Default network (visitors can switch on checkout)
        </Text>
        <Wrap spacing={2}>
          {PAYMENT_CHAINS.map((c) => {
            const active = c.id === defaultChainId;
            return (
              <WrapItem key={c.id}>
                <Button
                  size="sm"
                  h="34px"
                  px={3}
                  rounded="8px"
                  fontSize="12.5px"
                  fontWeight={active ? "600" : "500"}
                  bg={active ? "rgba(0, 82, 255, 0.16)" : "var(--bt-bg)"}
                  color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                  border="1px solid"
                  borderColor={
                    active ? "var(--bt-accent)" : "var(--bt-border-strong)"
                  }
                  _hover={{
                    bg: active ? "rgba(0, 82, 255, 0.24)" : "var(--bt-surface-2)",
                  }}
                  onClick={() =>
                    setStyles({ ...styles, defaultChainId: c.id })
                  }
                >
                  <Box
                    w="7px"
                    h="7px"
                    rounded="full"
                    bg={c.accentColor}
                    mr={2}
                  />
                  {c.name}
                </Button>
              </WrapItem>
            );
          })}
        </Wrap>
      </Stack>

      {/* Default Asset + Suggested Amount */}
      <HStack spacing={3} align="flex-end">
        <Stack spacing={1.5} flex="1">
          <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
            Default token
          </Text>
          <HStack spacing={2}>
            <Button
              flex="1"
              h="38px"
              rounded="9px"
              fontSize="13px"
              fontWeight="600"
              bg={defaultToken === "USDC" ? "var(--bt-accent)" : "var(--bt-bg)"}
              color={defaultToken === "USDC" ? "#FFFFFF" : "var(--bt-ink-muted)"}
              border="1px solid"
              borderColor={
                defaultToken === "USDC"
                  ? "var(--bt-accent)"
                  : "var(--bt-border-strong)"
              }
              onClick={() =>
                setStyles({ ...styles, defaultToken: "USDC" })
              }
            >
              USDC
            </Button>
            <Button
              flex="1"
              h="38px"
              rounded="9px"
              fontSize="13px"
              fontWeight="600"
              bg={defaultToken === "NATIVE" ? "var(--bt-accent)" : "var(--bt-bg)"}
              color={
                defaultToken === "NATIVE" ? "#FFFFFF" : "var(--bt-ink-muted)"
              }
              border="1px solid"
              borderColor={
                defaultToken === "NATIVE"
                  ? "var(--bt-accent)"
                  : "var(--bt-border-strong)"
              }
              onClick={() =>
                setStyles({ ...styles, defaultToken: "NATIVE" })
              }
            >
              ETH / Native
            </Button>
          </HStack>
        </Stack>

        <Stack spacing={1.5} w="140px">
          <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
            Default amount
          </Text>
          <Input
            h="38px"
            rounded="9px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontFamily="mono"
            fontSize="13.5px"
            placeholder={defaultToken === "USDC" ? "10" : "0.01"}
            value={styles?.defaultAmount || ""}
            onChange={(e) =>
              setStyles({ ...styles, defaultAmount: e.currentTarget.value })
            }
          />
        </Stack>
      </HStack>

      <Stack spacing={1.5}>
        <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
          Thank-you note shown after confirmation
        </Text>
        <Textarea
          minWidth="xs"
          title="Thank you note"
          rows={2}
          maxLength={500}
          placeholder={`${capFirstLetter(
            type.slice(0, type.indexOf(" ") > 0 ? type.indexOf(" ") : type.length)
          )} confirmed. Thank you!`}
          size="md"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border-strong)"
          rounded="10px"
          color="var(--bt-ink)"
          resize="none"
          value={content}
          onChange={(e) => setContent(e.currentTarget.value)}
        />
      </Stack>

      <SelectOptionButton
        options={["sm", "md", "lg"]}
        value={String(styles?.size || "md")}
        setValue={(e: any) => setStyles({ ...styles, size: e })}
        title="Size"
      />
      <IconPicker
        value={styles?.icon}
        setValue={(e: any) => setStyles({ ...styles, icon: e })}
      />

      {preview && (
        <>
          {(styles.btc || styles.eth) && type.includes("donate") && (
            <Donate
              title={title ? title : "Deposit"}
              type={type}
              content={content}
              style={styles}
              key={"donate" + content.toString()}
            />
          )}

          {(styles.btc || styles.eth) && type.includes("pay") && (
            <Pay
              type={type}
              title={title ? title : "Pay"}
              content={content}
              style={styles}
              key={"pay" + content.toString()}
            />
          )}
        </>
      )}
    </Stack>
  );
}
