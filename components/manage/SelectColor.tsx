import {
  Box,
  Button,
  Center,
  Collapse,
  Flex,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { buttonBgColorAtom, roundAtom, variantAtom } from "core/atoms";
import { BG_COLORS, BG_COLORS_SAMPLE } from "core/utils/constants";
import { useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";
import ReactGPicker from "react-gcolor-picker";

interface Props {
  title?: string;
  value: string;
  setValue: any;
  options?: any;
  withTitle?: boolean;
  top?: boolean;
  bottom?: boolean;
  reff?: boolean;
  defaultMode?: string;
}
export default function SelectColor({
  title,
  value,
  setValue,
  options,
  withTitle = true,
  top,
  bottom,
  defaultMode = "solid",
  reff,
}: Props) {
  // const bgColor = useAtomValue(buttonBgColorAtom);
  // const variant = useAtomValue(variantAtom);
  // const round = useAtomValue(roundAtom);
  const refContainer = useRef();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [width, setWidth] = useState(380);
  useEffect(() => {
    if (refContainer.current) {
      //@ts-ignore
      setWidth(refContainer.current.offsetWidth);
    }
  }, [reff, refContainer, isOpen]);

  return (
    <Flex
      gap={2}
      width={"100%"}
      alignItems={"center"}
      justifyContent={"center"}
      flexDirection={"column"}
    >

      {withTitle && (
        <Button
          h="46px"
          px={4}
          onClick={isOpen ? onClose : onOpen}
          width="100%"
          // @ts-ignore
          ref={refContainer}
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
          borderTopWidth={top ? "1px" : "0px"}
          roundedBottom={bottom ? "10px" : "0px"}
          roundedTop={top ? "10px" : "0px"}
          justifyContent="space-between"
          fontWeight="500"
          color="var(--bt-ink)"
          _hover={{ bg: "var(--bt-surface-2)" }}
        >
          <Text fontSize="14px">{title}</Text>
          <Box
            as="span"
            w="24px"
            h="24px"
            rounded="6px"
            border="1px solid rgba(255,255,255,0.22)"
            bg={value}
            flexShrink={0}
          />
        </Button>
      )}
      <Collapse startingHeight={0} in={withTitle ? isOpen : true}>
        <Center pt={2} pb={4}>
          <ReactGPicker
            value={value}
            defaultActiveTab={defaultMode}
            onChange={setValue}
            defaultColors={BG_COLORS_SAMPLE}
            popupWidth={width}
            format="hex"
            gradient
            solid
            showAlpha
            {...options}
          />
        </Center>
      </Collapse>
    </Flex>
  );
}
