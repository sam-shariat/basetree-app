import { useState } from "react";
import { Box, Button, Flex, Modal, ModalBody, ModalContent, ModalHeader, ModalOverlay, Select, Text, useDisclosure } from "@chakra-ui/react";
import { RiEyeLine } from "react-icons/ri";
import Preview from "components/Profile/Preview";

interface Props { json: any; onSave: () => void; compact?: boolean }

export default function PreviewModal({ json, onSave, compact = false }: Props) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [width, setWidth] = useState("390px");
  return <>
    <Button h="44px" w={compact ? "auto" : "100%"} variant="outline" leftIcon={<RiEyeLine />} onClick={onOpen}>Preview</Button>
    <Modal isOpen={isOpen} onClose={onClose} size="full" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent bg="var(--bt-bg)" color="var(--bt-ink)">
        <ModalHeader p={[3, 4]} borderBottom="1px solid var(--bt-border)">
          <Flex gap={2} align="center" justify="space-between" wrap="wrap">
            <Box><Text fontFamily="heading" fontSize="16px">Preview your draft</Text><Text fontSize="12px" fontWeight="400" color="var(--bt-ink-muted)">Your assistant uses published content. Use Test assistant to try its draft.</Text></Box>
            <Flex gap={2} align="center" wrap="wrap"><Select aria-label="Preview width" value={width} onChange={event => setWidth(event.target.value)} h="44px" w="130px"><option value="390px">Phone</option><option value="100%">Desktop</option></Select><Button h="44px" variant="outline" onClick={onClose}>Back to editing</Button><Button h="44px" bg="var(--bt-accent)" color="white" onClick={() => { onClose(); onSave(); }}>Publish</Button></Flex>
          </Flex>
        </ModalHeader>
        <ModalBody p={0} overflowY="auto"><Box maxW={width} w="100%" mx="auto" minW={0}><Preview json={json} w="100%" /></Box></ModalBody>
      </ModalContent>
    </Modal>
  </>;
}
