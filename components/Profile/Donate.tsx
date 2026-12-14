import {
  Box,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import React, { useEffect } from "react";
import { useAtom, useAtomValue } from "jotai";
import { fontAtom, nameAtom, openModalAtom } from "core/atoms";
import { Styles } from "types";
import SimpleLink from "./SimpleLink";
import PaymentModalContent from "./PaymentModalContent";

interface Props {
  title: string;
  content: string;
  style?: Styles;
  type: string;
  icon?: JSX.Element;
}

export default function Donate({ title, content, style, icon, type }: Props) {
  const eth = style?.eth;
  const mode = style?.mode;
  const { isOpen, onOpen, onClose } = useDisclosure();
  const name = useAtomValue(nameAtom);
  const font = useAtomValue(fontAtom);
  const [, setOpenModal] = useAtom(openModalAtom);

  useEffect(() => {
    setOpenModal(isOpen);
  }, [isOpen, setOpenModal]);

  return (
    <>
      {mode !== "button" ? (
        <SimpleLink
          title={title}
          styles={style}
          onClick={onOpen}
          url="#"
          icon={icon}
          type={type}
        />
      ) : eth ? (
        <PaymentModalContent
          mode="donate"
          recipient={eth}
          recipientLabel={name || undefined}
          successMessage={content}
          style={style}
        />
      ) : null}

      <Modal
        isOpen={isOpen}
        onClose={onClose}
        isCentered
        size="md"
        key={"donate-box-" + title}
      >
        <ModalOverlay bg="rgba(0, 0, 0, 0.72)" backdropFilter="blur(6px)" />
        <ModalContent
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border-strong)"
          rounded="16px"
          fontFamily={font}
          color="var(--bt-ink)"
        >
          <ModalHeader
            fontFamily="heading"
            fontSize="18px"
            borderBottom="1px solid var(--bt-border)"
          >
            {title}
          </ModalHeader>
          <ModalCloseButton color="var(--bt-ink-muted)" />
          <ModalBody py={5}>
            {eth ? (
              <PaymentModalContent
                mode="donate"
                recipient={eth}
                recipientLabel={name || undefined}
                successMessage={content}
                style={style}
              />
            ) : (
              <Box
                p={4}
                rounded="12px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                textAlign="center"
              >
                <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
                  No receiving wallet configured
                </Text>
                <Text fontSize="13px" color="var(--bt-ink-muted)" mt={1}>
                  This payment block doesn&apos;t have a destination address yet. Ask the Basename agent or owner to set a receiving wallet.
                </Text>
              </Box>
            )}
          </ModalBody>
          <ModalFooter pt={0} />
        </ModalContent>
      </Modal>
    </>
  );
}
