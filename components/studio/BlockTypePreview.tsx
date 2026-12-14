import React from "react";
import { Box, Flex } from "@chakra-ui/react";
import { keyframes } from "@emotion/react";

const pulsePlay = keyframes`
  0%, 100% { transform: scale(1); opacity: 0.9; }
  50% { transform: scale(1.1); opacity: 1; }
`;

const scrubBar = keyframes`
  0%, 100% { width: 28%; }
  50% { width: 74%; }
`;

const glideArrow = keyframes`
  0%, 100% { transform: translateX(0px); }
  50% { transform: translateX(3px); }
`;

const eqBounce = keyframes`
  0%, 100% { transform: scaleY(0.35); }
  50% { transform: scaleY(1); }
`;

const scanLine = keyframes`
  0%, 100% { transform: translateY(0px); opacity: 0.25; }
  50% { transform: translateY(22px); opacity: 0.85; }
`;

const gentleZoom = keyframes`
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
`;

const slideFeed = keyframes`
  0%, 100% { transform: translateY(0px); opacity: 0.92; }
  50% { transform: translateY(-2px); opacity: 1; }
`;

const drawStroke = keyframes`
  0%, 100% { stroke-dashoffset: 0; opacity: 0.95; }
  50% { stroke-dashoffset: -14; opacity: 1; }
`;

const REDUCED_MOTION_SX = {
  "@media (prefers-reduced-motion: reduce)": {
    "*, *::before, *::after": {
      animation: "none !important",
      transition: "none !important",
    },
  },
};

function Stage({ children }: { children: React.ReactNode }) {
  return (
    <Flex
      aria-hidden="true"
      h="52px"
      w="100%"
      rounded="8px"
      bg="#080B10"
      border="1px solid var(--bt-border)"
      align="center"
      justify="center"
      overflow="hidden"
      position="relative"
      px={2.5}
      sx={REDUCED_MOTION_SX}
    >
      {children}
    </Flex>
  );
}

/** Pure-CSS / SVG animated mini-previews with zero text nodes so button accessible text stays clean. */
export default function BlockTypePreview({ type }: { type: string }) {
  switch (type) {
    case "youtube video":
      return (
        <Stage>
          <Box
            w="56px"
            h="34px"
            rounded="5px"
            bg="#10151E"
            border="1px solid rgba(0, 82, 255, 0.35)"
            position="relative"
            display="flex"
            alignItems="center"
            justifyContent="center"
            overflow="hidden"
          >
            <Box
              w="0"
              h="0"
              ml="2px"
              borderTop="5px solid transparent"
              borderBottom="5px solid transparent"
              borderLeft="9px solid #78A6FF"
              animation={`${pulsePlay} 2.2s ease-in-out infinite`}
            />
            <Box
              position="absolute"
              bottom={0}
              left={0}
              right={0}
              h="2.5px"
              bg="rgba(255,255,255,0.08)"
            >
              <Box
                h="100%"
                bg="#0052FF"
                animation={`${scrubBar} 3.2s ease-in-out infinite`}
              />
            </Box>
          </Box>
        </Stage>
      );

    case "simple link":
      return (
        <Stage>
          <Flex
            w="88%"
            h="24px"
            rounded="7px"
            bg="#10151E"
            border="1px solid rgba(0, 82, 255, 0.4)"
            px={2}
            align="center"
            justify="space-between"
          >
            <Box w="54%" h="5px" rounded="full" bg="rgba(244,246,250,0.45)" />
            <Box
              w="7px"
              h="7px"
              borderTop="1.5px solid #78A6FF"
              borderRight="1.5px solid #78A6FF"
              transform="rotate(45deg)"
              animation={`${glideArrow} 2s ease-in-out infinite`}
            />
          </Flex>
        </Stage>
      );

    case "text paragraph":
    case "block":
      return (
        <Stage>
          <Flex direction="column" gap={1.5} w="84%">
            <Box w="90%" h="4px" rounded="full" bg="rgba(244,246,250,0.5)" />
            <Box
              w="72%"
              h="4px"
              rounded="full"
              bg="rgba(244,246,250,0.28)"
              animation={`${slideFeed} 2.8s ease-in-out infinite`}
            />
            <Box w="54%" h="4px" rounded="full" bg="rgba(120,166,255,0.45)" />
          </Flex>
        </Stage>
      );

    case "heading":
      return (
        <Stage>
          <Flex direction="column" gap={1.5} w="80%">
            <Box
              w="70%"
              h="7px"
              rounded="full"
              bg="rgba(244,246,250,0.72)"
              animation={`${slideFeed} 2.6s ease-in-out infinite`}
            />
            <Box w="38%" h="2.5px" rounded="full" bg="#0052FF" />
          </Flex>
        </Stage>
      );

    case "ipfs image":
    case "image link":
      return (
        <Stage>
          <Box
            w="62px"
            h="34px"
            rounded="6px"
            bg="linear-gradient(135deg, rgba(0,82,255,0.28), rgba(74,222,128,0.18))"
            border="1px solid rgba(255,255,255,0.14)"
            overflow="hidden"
            position="relative"
            animation={`${gentleZoom} 3.6s ease-in-out infinite`}
          >
            <Box
              position="absolute"
              top="7px"
              right="9px"
              w="7px"
              h="7px"
              rounded="full"
              bg="rgba(255,255,255,0.65)"
            />
            <Box
              position="absolute"
              bottom="-6px"
              left="6px"
              w="28px"
              h="22px"
              transform="rotate(38deg)"
              bg="rgba(0, 82, 255, 0.5)"
            />
            <Box
              position="absolute"
              bottom="-8px"
              right="4px"
              w="26px"
              h="20px"
              transform="rotate(42deg)"
              bg="rgba(74, 222, 128, 0.35)"
            />
          </Box>
        </Stage>
      );

    case "pdf document":
      return (
        <Stage>
          <Box
            w="34px"
            h="38px"
            rounded="5px"
            bg="#10151E"
            border="1px solid rgba(255,255,255,0.2)"
            position="relative"
            p={1.5}
            overflow="hidden"
          >
            <Box
              position="absolute"
              top={0}
              right={0}
              w="8px"
              h="8px"
              bg="rgba(0, 82, 255, 0.55)"
              borderBottomLeftRadius="4px"
            />
            <Box w="14px" h="3px" rounded="full" bg="#78A6FF" mt={1} mb={1.5} />
            <Box w="22px" h="2.5px" rounded="full" bg="rgba(255,255,255,0.3)" mb={1} />
            <Box w="18px" h="2.5px" rounded="full" bg="rgba(255,255,255,0.25)" />
            <Box
              position="absolute"
              top="4px"
              left="3px"
              right="3px"
              h="2px"
              bg="#60A5FA"
              animation={`${scanLine} 2.8s ease-in-out infinite`}
            />
          </Box>
        </Stage>
      );

    case "payment button":
    case "donate button":
      return (
        <Stage>
          <Flex
            w="88%"
            h="24px"
            rounded="full"
            bg="rgba(0, 82, 255, 0.22)"
            border="1px solid rgba(0, 82, 255, 0.55)"
            px={2}
            align="center"
            justify="space-between"
          >
            <Box
              w="12px"
              h="12px"
              rounded="full"
              bg="#2775CA"
              animation={`${pulsePlay} 2s ease-in-out infinite`}
            />
            <Box w="46%" h="4px" rounded="full" bg="rgba(255,255,255,0.65)" />
            <Box
              w="7px"
              h="7px"
              rounded="full"
              bg="#4ADE80"
              animation={`${pulsePlay} 1.6s ease-in-out infinite`}
            />
          </Flex>
        </Stage>
      );

    case "soundcloud track":
      return (
        <Stage>
          <Flex align="center" gap="4px" h="26px">
            {[0, 0.2, 0.4, 0.15, 0.35].map((delay, idx) => (
              <Box
                key={idx}
                w="4px"
                h={idx % 2 === 0 ? "22px" : "15px"}
                rounded="full"
                bg={idx === 2 ? "#78A6FF" : "#0052FF"}
                transformOrigin="center bottom"
                animation={`${eqBounce} 1.1s ease-in-out ${delay}s infinite`}
              />
            ))}
          </Flex>
        </Stage>
      );

    case "tweet":
    case "twitter timeline":
    case "farcaster cast":
      return (
        <Stage>
          <Flex
            direction="column"
            gap={1.5}
            w="84%"
            animation={`${slideFeed} 2.6s ease-in-out infinite`}
          >
            <Flex align="center" gap={1.5}>
              <Box
                w="9px"
                h="9px"
                rounded="full"
                bg={type === "farcaster cast" ? "#8A63D2" : "#78A6FF"}
              />
              <Box w="40%" h="3.5px" rounded="full" bg="rgba(255,255,255,0.55)" />
            </Flex>
            <Box w="92%" h="3px" rounded="full" bg="rgba(255,255,255,0.28)" />
            <Box w="68%" h="3px" rounded="full" bg="rgba(255,255,255,0.2)" />
          </Flex>
        </Stage>
      );

    case "nft link":
    case "nft gallery":
    case "nft slider":
      return (
        <Stage>
          <Flex gap={1.5} align="center" animation={`${slideFeed} 3s ease-in-out infinite`}>
            {[0, 1, 2].map((i) => (
              <Box
                key={i}
                w={i === 1 ? "22px" : "16px"}
                h={i === 1 ? "28px" : "22px"}
                rounded="5px"
                bg={
                  i === 1
                    ? "linear-gradient(135deg, rgba(0,82,255,0.45), rgba(147,184,255,0.28))"
                    : "rgba(255,255,255,0.08)"
                }
                border="1px solid"
                borderColor={i === 1 ? "rgba(0,82,255,0.65)" : "rgba(255,255,255,0.12)"}
              />
            ))}
          </Flex>
        </Stage>
      );

    case "token chart":
      return (
        <Stage>
          <Box w="86%" h="30px" position="relative">
            <svg width="100%" height="30" viewBox="0 0 100 30" fill="none">
              <path
                d="M4 24 L22 18 L36 21 L54 11 L70 14 L92 5"
                stroke="#4ADE80"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="6 3"
                style={{ animation: `${drawStroke} 2.6s linear infinite` }}
              />
              <circle cx="92" cy="5" r="3" fill="#4ADE80" />
            </svg>
          </Box>
        </Stage>
      );

    case "embed":
    default:
      return (
        <Stage>
          <Box
            w="76%"
            h="34px"
            rounded="6px"
            bg="#10151E"
            border="1px solid rgba(255,255,255,0.16)"
            overflow="hidden"
          >
            <Flex
              px={1.5}
              py={1}
              gap={1}
              borderBottom="1px solid rgba(255,255,255,0.08)"
            >
              <Box w="4px" h="4px" rounded="full" bg="rgba(248,113,113,0.7)" />
              <Box w="4px" h="4px" rounded="full" bg="rgba(250,204,21,0.7)" />
              <Box w="4px" h="4px" rounded="full" bg="rgba(74,222,128,0.7)" />
            </Flex>
            <Flex p={1.5} align="center" justify="center">
              <Box
                w="65%"
                h="8px"
                rounded="3px"
                bg="rgba(0, 82, 255, 0.28)"
                animation={`${pulsePlay} 2.4s ease-in-out infinite`}
              />
            </Flex>
          </Box>
        </Stage>
      );
  }
}
