import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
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

export default function Pay({ title, content, style, icon, type }: Props) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const eth = style?.eth;
  const font = useAtomValue(fontAtom);
  const name = useAtomValue(nameAtom);
  const [, setOpenModal] = useAtom(openModalAtom);

  useEffect(() => {
    setOpenModal(isOpen);
  }, [isOpen, setOpenModal]);

  return (
    <>
      <SimpleLink
        title={title}
        styles={style}
        onClick={onOpen}
        url="#"
        icon={icon}
        type={type}
      />

      <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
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
                mode="pay"
                recipient={eth}
                recipientLabel={name || undefined}
                successMessage={content}
                style={style}
              />
            ) : null}
          </ModalBody>
          <ModalFooter pt={0} />
        </ModalContent>
      </Modal>
    </>
  );
}
