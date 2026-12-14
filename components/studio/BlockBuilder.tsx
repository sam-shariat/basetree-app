import { trackStudioEvent } from "core/lib/studio/metrics";
import { useEffect, useRef, useState } from "react";
import { Badge, Box, Button, Flex, Grid, Heading, HStack, IconButton, Input, Select, Stack, Text, Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerCloseButton, DrawerBody, useMediaQuery, useToast, Switch, Avatar, Wrap, WrapItem } from "@chakra-ui/react";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  linksAtom,
  selectedBlockIdAtom,
  openStudioAssistantAtom,
  openProfileDetailsAtom,
  socialsArrayAtom,
  horizontalSocialAtom,
  socialButtonsAtom,
  showDomainAtom,
  showSkillsAtom,
  skillsAtom,
  showAiChatAtom,
  aiConfigAtom,
  showOnChainScoreAtom,
  studioTabAtom,
  inboxCountAtom,
} from "core/atoms";
import { applyBlockOperations, importBlocks, newBlockId, BLOCK_TYPES } from "core/lib/blocks/model";
import { BLOCK_LABELS, ESSENTIAL_BLOCKS, createBlock, configuredPaymentRecipient, moveBlockTo, detectBlockType, publicAssetUrl } from "core/lib/blocks/builder";
import type { BlockNode } from "core/lib/blocks/model";
import { LinkIcon } from "components/logos";
import ProfileLink from "components/Profile/Link";
import ManageLink from "components/manage/ManageLink";
import BlockTypePreview from "components/studio/BlockTypePreview";
import useUploadJsonFile from "core/lib/hooks/use-upload";
import { RiAddLine, RiArrowDownLine, RiArrowUpLine, RiCloseLine, RiDeleteBinLine, RiDragMove2Line, RiEyeLine, RiEyeOffLine, RiFileCopyLine } from "react-icons/ri";

function PaletteItem({ type, add }: { type: string; add: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `palette:${type}`, data: { kind: "palette", type } });
  const { onKeyDown: _keyboardDrag, ...pointerListeners } = listeners || {};
  return (
    <Button
      ref={setNodeRef}
      {...attributes}
      {...pointerListeners}
      onClick={add}
      h="auto"
      minH="102px"
      p={2}
      rounded="12px"
      flexDir="column"
      alignItems="stretch"
      justifyContent="space-between"
      gap={2}
      fontSize="12.5px"
      fontWeight="600"
      bg="var(--bt-bg)"
      border="1px solid var(--bt-border)"
      _hover={{ borderColor: "var(--bt-accent)", bg: "var(--bt-surface-2)" }}
      opacity={isDragging ? 0.4 : 1}
      whiteSpace="normal"
      textAlign="left"
    >
      <BlockTypePreview type={type} />
      <Flex align="center" gap={1.5} minW={0} w="100%">
        <Box flexShrink={0} color="var(--bt-ink-muted)">
          <LinkIcon type={type} size={15} />
        </Box>
        <Box as="span" isTruncated>
          {BLOCK_LABELS[type]}
        </Box>
      </Flex>
    </Button>
  );
}
function InsertPoint({ beforeId, add, subtle = false }: { beforeId?: string; add: () => void; subtle?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `insert:${beforeId || "end"}`, data: { beforeId } });
  if (subtle) {
    return (
      <Box
        ref={setNodeRef}
        py={isOver ? 1.5 : 0.5}
        role="group"
      >
        <Button
          onClick={add}
          aria-label={beforeId ? "Add content here" : "Add content at end"}
          variant="ghost"
          h={isOver ? "40px" : "20px"}
          w="100%"
          color={isOver ? "white" : "var(--bt-ink-muted)"}
          bg={isOver ? "var(--bt-accent)" : "transparent"}
          border={isOver ? "1px dashed var(--bt-accent)" : "1px solid transparent"}
          fontSize="11.5px"
          opacity={isOver ? 1 : 0}
          _hover={{ opacity: 1, h: "36px", border: "1px dashed var(--bt-border-strong)", bg: "rgba(0, 82, 255, 0.06)" }}
          _focusVisible={{ opacity: 1, h: "36px", border: "1px dashed var(--bt-accent)" }}
          transition="all 0.14s ease"
          leftIcon={<RiAddLine />}
        >
          Add here
        </Button>
      </Box>
    );
  }
  return <Box ref={setNodeRef} py={2}><Button onClick={add} aria-label={beforeId ? "Add content here" : "Add content at end"} variant="ghost" h="44px" w="100%" color={isOver ? "white" : "var(--bt-ink-muted)"} bg={isOver ? "var(--bt-accent)" : "transparent"} border="1px dashed" borderColor={isOver ? "var(--bt-accent)" : "var(--bt-border)"} fontSize="12px" leftIcon={<RiAddLine />}>Add here</Button></Box>;
}
function CanvasBlock({ block, selected, select, duplicate, remove, toggleHidden, move, index, count }: {
  block: BlockNode; selected: boolean; select: () => void; duplicate: () => void; remove: () => void; toggleHidden: () => void; move: (position: number) => void; index: number; count: number;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const supported = BLOCK_TYPES.includes(block.type as typeof BLOCK_TYPES[number]);
  const isHidden = Boolean(block.hidden || block.styles?.hidden);
  return <Box ref={setNodeRef} data-block-id={block.id} style={{ transform: CSS.Transform.toString(transform), transition }} opacity={isDragging ? 0.3 : isHidden ? 0.65 : 1} border="1px solid" borderColor={selected ? "var(--bt-accent)" : "var(--bt-border)"} borderRadius="12px" bg="var(--bt-surface)" boxShadow={selected ? "0 0 0 1px var(--bt-accent)" : "none"}>
    <Flex align="center" gap={1} px={2} py={1} borderBottom="1px solid var(--bt-border)" wrap="wrap">
      <IconButton ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move ${block.title || BLOCK_LABELS[block.type]}`} icon={<RiDragMove2Line />} h="44px" minW="44px" variant="ghost" style={{ touchAction: "none" }} cursor="grab" />
      <Button onClick={select} flex={1} minW={0} h="44px" variant="ghost" justifyContent="flex-start" fontSize="13px" isTruncated>{block.title || BLOCK_LABELS[block.type] || "Preserved content"}</Button>
      {isHidden && <Badge px={2} py={0.5} rounded="full" bg="var(--bt-bg)" color="var(--bt-ink-muted)" fontFamily="mono" fontSize="10px">Hidden</Badge>}
      <IconButton aria-label={isHidden ? `Show ${block.title || "block"} on page` : `Hide ${block.title || "block"} from page`} title={isHidden ? "Show on page" : "Hide from page"} icon={isHidden ? <RiEyeOffLine /> : <RiEyeLine />} h="36px" minW="36px" variant="ghost" color={isHidden ? "#FCA5A5" : "var(--bt-ink-muted)"} onClick={toggleHidden} />
      <IconButton aria-label={`Move ${block.title} up`} title="Move up" icon={<RiArrowUpLine />} h="44px" minW="44px" variant="ghost" isDisabled={index === 0} onClick={() => move(index - 1)} />
      <IconButton aria-label={`Move ${block.title} down`} title="Move down" icon={<RiArrowDownLine />} h="44px" minW="44px" variant="ghost" isDisabled={index === count - 1} onClick={() => move(index + 1)} />
    </Flex>
    <Box p={4} role="button" tabIndex={0} aria-label={`Edit ${block.title || block.type}`} onClickCapture={event => { event.preventDefault(); event.stopPropagation(); select(); }} onKeyDown={event => { if (["Enter", " "].includes(event.key)) { event.preventDefault(); select(); } }} _focusVisible={{ outline: "2px solid var(--bt-accent)", outlineOffset: "2px" }}>
      <Box {...({ inert: "" } as any)} pointerEvents="none">
        {supported && (block.url || block.image || block.content || ["heading", "payment button", "donate button"].includes(block.type)) ? <ProfileLink {...block} icon={<LinkIcon type={block.styles?.icon || block.type} size={22} />} /> : !supported ? <Text fontSize="14px">This content type is preserved. Its original data will be kept when you publish.</Text> : null}
        {supported && !block.url && !block.content && !block.image && !["heading", "payment button", "donate button"].includes(block.type) && <Text color="var(--bt-ink-muted)" fontSize="13px">Select to add {BLOCK_LABELS[block.type]?.toLowerCase()}.</Text>}
      </Box>
    </Box>
    {selected && <Flex px={2} pb={2} gap={1} justify="flex-end"><IconButton h="44px" minW="44px" variant="ghost" aria-label={`Duplicate ${block.title}`} icon={<RiFileCopyLine />} onClick={duplicate} /><IconButton h="44px" minW="44px" variant="ghost" aria-label={`Delete ${block.title}`} icon={<RiDeleteBinLine />} onClick={remove} /></Flex>}
  </Box>;
}
export default function BlockBuilder({ profile }: { profile?: any }) {
  const [links, setLinks] = useAtom(linksAtom);
  const [selectedId, setSelectedId] = useAtom(selectedBlockIdAtom);
  const address = configuredPaymentRecipient(profile || {});
  const [, setProfileDetails] = useAtom(openProfileDetailsAtom);
  const [, setAssistantRequested] = useAtom(openStudioAssistantAtom);
  const socials = useAtomValue(socialsArrayAtom);
  const [horizontalSocial, setHorizontalSocial] = useAtom(horizontalSocialAtom);
  const [socialButtons, setSocialButtons] = useAtom(socialButtonsAtom);
  const [showDomain, setShowDomain] = useAtom(showDomainAtom);
  const [showSkills, setShowSkills] = useAtom(showSkillsAtom);
  const skillsText = useAtomValue(skillsAtom);
  const [showAiChat, setShowAiChat] = useAtom(showAiChatAtom);
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const [showOnChainScore, setShowOnChainScore] = useAtom(showOnChainScoreAtom);
  const setStudioTab = useSetAtom(studioTabAtom);
  const inboxCount = useAtomValue(inboxCountAtom);
  const socialsVisible = Boolean(horizontalSocial || socialButtons);
  const parsedSkills = String(skillsText || "").split(",").map(s => s.trim()).filter(Boolean);
  const [wide] = useMediaQuery("(min-width: 1000px)");
  const [panel, setPanel] = useState<"edit" | "add" | null>(null);
  const [beforeId, setBeforeId] = useState<string>();
  const [query, setQuery] = useState("");
  const [showAllTypes, setShowAllTypes] = useState(false);
  const [dragLabel, setDragLabel] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [uploadError, setUploadError] = useState("");
  const failedFile = useRef<File | null>(null);
  const alive = useRef(true);
  const toast = useToast();
  const { uploadBinaryFile, isLoading } = useUploadJsonFile();
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (selectedId && !links.some(block => block.id === selectedId)) { setSelectedId(null); if (panel === "edit") setPanel(null); } }, [links, selectedId, setSelectedId, panel]);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: (event, args) => {
    const containers = args.context.droppableContainers;
    return sortableKeyboardCoordinates(event, { ...args, context: { ...args.context, droppableContainers: {
      getEnabled: () => containers.getEnabled().filter(item => item.data.current?.sortable),
      get: (id: any) => containers.get(id),
    } as any } });
  } }));
  useEffect(() => { if (selectedId) setPanel("edit"); }, [selectedId]);
  const selected = links.find(block => block.id === selectedId);
  const openAdd = (anchor?: string) => { trackStudioEvent("picker_opened"); setBeforeId(anchor); setPanel("add"); setQuery(""); };
  const insert = (type: string, anchor = beforeId, patch = {}) => {
    const block = { ...createBlock(type, address), ...patch };
    trackStudioEvent("block_inserted", { blockType: type, count: 1 });
    setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "insert", block, beforeId: anchor && previous.some(item => item.id === anchor) ? anchor : undefined }]));
    setSelectedId(block.id); setPanel("edit"); return block.id;
  };
  const update = (id: string, patch: any) => setLinks(previous => previous.some(block => block.id === id) ? applyBlockOperations(importBlocks(previous), [{ type: "update", id, patch }]) : previous);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragLabel("");
    if (!over) return;
    const anchor = String(over.id).startsWith("insert:") ? over.data.current?.beforeId : String(over.id);
    if (active.data.current?.kind === "palette") { insert(active.data.current.type, anchor); return; }
    if (active.id === over.id || active.id === anchor) return;
    trackStudioEvent("reorder_completed", { count: links.length });
    setLinks(previous => String(over.id).startsWith("insert:")
      ? applyBlockOperations(importBlocks(previous), [{ type: "move", id: String(active.id), beforeId: anchor }])
      : moveBlockTo(previous, String(active.id), previous.findIndex(block => block.id === over.id)));
  };
  const upload = async (file: File) => {
    failedFile.current = file; setUploadError("");
    if (file.size > 3 * 1024 * 1024 || !["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) { setUploadError("Choose a PDF, PNG, JPEG, GIF or WebP up to 3 MB."); return; }
    const anchor = beforeId;
    const result = await uploadBinaryFile(file);
    if (!alive.current) return;
    if (!result.uri || result.error) { setUploadError(result.error || "Upload failed. Your page has been kept."); return; }
    failedFile.current = null;
    insert(file.type === "application/pdf" ? "pdf document" : "ipfs image", anchor, { title: file.name, ...(file.type === "application/pdf" ? { url: result.uri } : { image: result.uri }) });
  };
  const picker = <Stack spacing={4}>
    <Heading size="sm">Add content</Heading><Input aria-label="Search content types" placeholder="Search links, PDFs, payments…" value={query} onChange={event => setQuery(event.target.value)} h="44px" />
    <Text fontSize="12px" color="var(--bt-ink-muted)">{wide ? "Choose a type or drag it to an insertion line." : "Choose what you want to add."}</Text>
    <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2}>{[...ESSENTIAL_BLOCKS, ...((showAllTypes || query) ? BLOCK_TYPES.filter(type => !ESSENTIAL_BLOCKS.includes(type)) : [])].filter(type => `${BLOCK_LABELS[type]} ${type}`.toLowerCase().includes(query.toLowerCase())).map(type => <PaletteItem key={type} type={type} add={() => insert(type)} />)}</Grid>
    {!query && <Button h="44px" variant="outline" onClick={() => setShowAllTypes(value => !value)} aria-expanded={showAllTypes}>{showAllTypes ? "Fewer content types" : "More content types"}</Button>}
    <Text as="label" htmlFor="paste-content-link" fontSize="13px">Or paste a link</Text><Input id="paste-content-link" placeholder="https://…" value={pasteUrl} onChange={event => setPasteUrl(event.target.value)} h="44px" />
    <Button h="44px" isDisabled={!/^https?:\/\//i.test(pasteUrl)} onClick={() => { insert(detectBlockType(pasteUrl), beforeId, { url: pasteUrl }); setPasteUrl(""); }}>Add this link</Button>
    <Text as="label" fontSize="13px">Upload an image or PDF<Input aria-label="Upload image or PDF" type="file" accept="application/pdf,image/png,image/jpeg,image/gif,image/webp" mt={2} p={2} h="48px" disabled={isLoading} onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ""; }} /></Text>
    <Text fontSize="12px" color="var(--bt-ink-muted)">Uploaded files are public, even before you publish the page.</Text>
  </Stack>;
  const inspector = selected ? <Stack spacing={4}><Text fontSize="12px" color="var(--bt-ink-muted)">{BLOCK_LABELS[selected.type] || selected.type}</Text><Heading size="sm">Edit content</Heading>
      <Flex as="label" minH="44px" justify="space-between" align="center" gap={3} fontSize="13px">Show on page<Switch aria-label="Show on page" isChecked={!selected.hidden && !selected.styles?.hidden} onChange={event => update(selected.id!, { hidden: !event.target.checked, ...(selected.styles?.hidden ? { styles: { ...selected.styles, hidden: false } } : {}) })} /></Flex>
      <Flex as="label" minH="44px" justify="space-between" align="center" gap={3} fontSize="13px">Use in assistant answers<Switch aria-label="Use in assistant answers" isChecked={selected.agentKnowledge !== false} isDisabled={selected.hidden} onChange={event => update(selected.id!, { agentKnowledge: event.target.checked })} /></Flex>
      {selected.type === "pdf document" && (
        <Stack spacing={1}>
          <Flex as="label" minH="44px" justify="space-between" align="center" gap={3} fontSize="13px">
            Extract PDF text for assistant
            <Switch
              aria-label="Extract PDF text for assistant"
              isChecked={Boolean(selected.extractPdfForAgent)}
              isDisabled={Boolean(selected.hidden || selected.styles?.hidden || selected.agentKnowledge === false)}
              onChange={(event) => update(selected.id!, { extractPdfForAgent: event.target.checked })}
            />
          </Flex>
          <Text fontSize="12px" color="var(--bt-ink-muted)">
            Opt-in: extracts readable text from your public PDF once when visitors ask about it.
          </Text>
        </Stack>
      )}
      {selected.hidden && <Text fontSize="12px" color="var(--bt-ink-muted)">Hidden from your page and assistant. Published data remains public on-chain and on IPFS.</Text>}
      <Button h="44px" variant="outline" onClick={() => { setPanel(null); setAssistantRequested(true); }}>Ask assistant about this content</Button><ManageLink key={selected.id} {...selected} id={selected.id!} icon={<LinkIcon type={selected.type} size={20} />} inspector onChange={update} />
      <Flex gap={2} wrap="wrap"><Button h="44px" onClick={() => { const id = newBlockId(); setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "duplicate", id: selected.id!, newId: id }])); setSelectedId(id); }}>Duplicate content</Button><Button h="44px" variant="outline" onClick={() => { setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "remove", id: selected.id! }])); setPanel(null); }}>Delete content</Button></Flex>
      <Text as="label" fontSize="13px">
        Position on page
        <Select
          aria-label="Content position"
          value={links.findIndex(block => block.id === selected.id)}
          onChange={event => setLinks(previous => moveBlockTo(previous, selected.id!, Number(event.target.value)))}
          mt={2}
          h="44px"
        >
          {links.map((block, index) => (
            <option key={block.id} value={index} style={{ background: "#10151E", color: "#F4F7FB" }}>
              {index + 1} of {links.length}
            </option>
          ))}
        </Select>
      </Text>
      <Button h="44px" variant="outline" onClick={() => { setSelectedId(null); setPanel(null); }}>Done editing</Button></Stack> : <Text>Select content on your page to edit it.</Text>;
  return <DndContext sensors={sensors} collisionDetection={args => args.pointerCoordinates ? pointerWithin(args) : closestCenter({ ...args, droppableContainers: args.droppableContainers.filter(item => item.data.current?.sortable) })} onDragStart={({ active }) => setDragLabel(BLOCK_LABELS[active.data.current?.type] || links.find(block => block.id === active.id)?.title || "Content")} onDragCancel={() => setDragLabel("")} onDragEnd={onDragEnd}>
    <Grid templateColumns={wide && panel ? "minmax(0, 1fr) 340px" : "minmax(0, 1fr)"} gap={[3, 5]} minW={0} alignItems="start">
      <Box minW={0} maxW="720px" w="100%" mx="auto" onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={event => { if (event.dataTransfer.files.length) { event.preventDefault(); void upload(event.dataTransfer.files[0]); } }}>
        {profile && (
          <Stack spacing={3} mb={5}>
            {/* 1. Profile Header, Skills & Quick Visibility */}
            <Box p={[4, 5]} border="1px solid var(--bt-border)" borderRadius="12px" bg="var(--bt-surface)">
              <Flex gap={3} align="start" justify="space-between" wrap="wrap">
                <Avatar bg="rgba(0,82,255,.16)" color="var(--bt-ink)" name={profile.title || profile.name} src={/^(https?:|ipfs:|\/api\/ipfs\/)/.test(profile.avatar || "") ? publicAssetUrl(profile.avatar) : undefined} size={["md", "lg"]} />
                <Box minW="120px" flex={1}>
                  <Text fontFamily="mono" fontSize="12px" color="var(--bt-ink-muted)" mb={1}>{profile.name}</Text>
                  <Heading size="md" overflowWrap="anywhere">{profile.title || profile.name}</Heading>
                  {profile.subtitle && <Text mt={1} fontSize="14px">{profile.subtitle}</Text>}
                </Box>
                <Button h="36px" px={3.5} w={["100%", "auto"]} size="sm" variant="outline" flexShrink={0} onClick={() => setProfileDetails(true)}>Edit profile</Button>
              </Flex>
              {profile.bio && <Text mt={3} fontSize="14px" whiteSpace="pre-wrap" overflowWrap="anywhere">{profile.bio}</Text>}
              {parsedSkills.length > 0 && (
                <Wrap spacing={1.5} mt={3}>
                  {parsedSkills.slice(0, 8).map((tag) => (
                    <WrapItem key={tag}>
                      <Badge px={2} py={0.5} rounded="full" bg="var(--bt-bg)" color="var(--bt-ink-muted)" border="1px solid var(--bt-border)" fontSize="11px" textTransform="none">
                        {tag}
                      </Badge>
                    </WrapItem>
                  ))}
                </Wrap>
              )}
              <Flex mt={3.5} pt={3} borderTop="1px solid var(--bt-border)" gap={4} flexWrap="wrap" align="center">
                <Flex as="label" align="center" gap={2} fontSize="12.5px" color="var(--bt-ink-muted)" minH="32px">
                  <Switch size="sm" colorScheme="blue" aria-label="Show handle on page" isChecked={showDomain} onChange={(e) => setShowDomain(e.target.checked)} />
                  Show handle
                </Flex>
                <Flex as="label" align="center" gap={2} fontSize="12.5px" color="var(--bt-ink-muted)" minH="32px">
                  <Switch size="sm" colorScheme="blue" aria-label="Show skills on page" isChecked={showSkills} onChange={(e) => setShowSkills(e.target.checked)} />
                  Show skills
                </Flex>
              </Flex>
            </Box>

            {/* 2. Social Media Links Section (mirrors Preview) */}
            <Box p={4} border="1px solid var(--bt-border)" borderRadius="12px" bg="var(--bt-surface)" opacity={socialsVisible ? 1 : 0.72}>
              <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                <HStack spacing={2}>
                  <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                    Social links
                  </Text>
                  <Badge px={2} py={0.5} rounded="full" bg="var(--bt-bg)" color="var(--bt-ink-muted)" fontFamily="mono" fontSize="10px">
                    {socials.length} connected
                  </Badge>
                </HStack>
                <HStack spacing={2}>
                  <Button h="36px" size="sm" variant="outline" px={3} onClick={() => setProfileDetails(true)}>
                    Edit socials
                  </Button>
                  <Switch
                    size="sm"
                    colorScheme="blue"
                    aria-label="Show social links on page"
                    isChecked={socialsVisible}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setHorizontalSocial(next);
                      if (!next) setSocialButtons(false);
                    }}
                  />
                </HStack>
              </Flex>
              {socials.length > 0 ? (
                <Wrap spacing={1.5} mt={2.5}>
                  {socials.slice(0, 8).map((s) => (
                    <WrapItem key={s.key}>
                      <HStack spacing={1.5} px={2.5} py={1} rounded="full" bg="var(--bt-bg)" border="1px solid var(--bt-border)">
                        <LinkIcon type={s.key} size={13} />
                        <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                          {s.value}
                        </Text>
                      </HStack>
                    </WrapItem>
                  ))}
                </Wrap>
              ) : (
                <Text mt={2} fontSize="12px" color="var(--bt-ink-muted)">
                  No X, Farcaster, GitHub, or other social links added yet.
                </Text>
              )}
            </Box>

            {/* 3. AI Assistant Section (mirrors Preview) */}
            <Box p={4} border="1px solid var(--bt-border)" borderRadius="12px" bg="var(--bt-surface)" opacity={showAiChat ? 1 : 0.72}>
              <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                <Stack spacing={0.5} minW={0} flex={1}>
                  <HStack spacing={2} flexWrap="wrap">
                    <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                      {aiConfig.agentName?.trim() || "AI Assistant"}
                    </Text>
                    <Badge
                      px={2}
                      py={0.5}
                      rounded="full"
                      bg={showAiChat ? "rgba(34, 197, 94, 0.14)" : "var(--bt-bg)"}
                      color={showAiChat ? "#4ADE80" : "var(--bt-ink-muted)"}
                      fontFamily="mono"
                      fontSize="10px"
                    >
                      {showAiChat ? "Visible" : "Hidden"}
                    </Badge>
                    {inboxCount > 0 && (
                      <Badge px={2} py={0.5} rounded="full" bg="rgba(0, 82, 255, 0.16)" color="#93B8FF" fontFamily="mono" fontSize="10px">
                        {inboxCount} inbox
                      </Badge>
                    )}
                  </HStack>
                  <Text fontSize="12px" color="var(--bt-ink-muted)" noOfLines={1}>
                    {aiConfig.greeting?.trim() || "Visitors can chat with your assistant, run skills, or send direct requests."}
                  </Text>
                </Stack>
                <HStack spacing={2} flexShrink={0}>
                  <Button h="36px" size="sm" variant="outline" px={3} onClick={() => setStudioTab(2)}>
                    Customize
                  </Button>
                  <Switch
                    size="sm"
                    colorScheme="blue"
                    aria-label="Show AI Assistant on page"
                    isChecked={showAiChat}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setShowAiChat(val);
                      setAiConfig((prev) => ({ ...prev, enabled: val }));
                    }}
                  />
                </HStack>
              </Flex>
            </Box>
          </Stack>
        )}
        <Flex gap={2} justify="space-between" align="center" mb={3} wrap="wrap"><Box flex={1} minW="140px"><Heading size="sm">Your page content</Heading><Text fontSize="13px" color="var(--bt-ink-muted)" mt={1}>Select to edit. Drag the handle to arrange.</Text></Box><Button h="44px" bg="var(--bt-accent)" color="white" leftIcon={<RiAddLine />} onClick={() => openAdd()}>Add content</Button></Flex>
        {isLoading && <Text role="status" py={3}>Uploading your file…</Text>}{uploadError && <Box role="alert" p={3} border="1px solid var(--bt-border)" mb={3}><Text fontSize="13px">{uploadError}</Text><Button mt={2} size="sm" h="44px" onClick={() => failedFile.current && void upload(failedFile.current)}>Retry upload</Button></Box>}
        <SortableContext items={links.map(block => block.id!)} strategy={verticalListSortingStrategy}>{links.map((block, index) => <Box key={block.id}><InsertPoint subtle beforeId={block.id} add={() => openAdd(block.id)} /><CanvasBlock block={block as BlockNode} selected={selectedId === block.id} select={() => { setSelectedId(block.id!); setPanel("edit"); }} duplicate={() => { const id = newBlockId(); setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "duplicate", id: block.id!, newId: id }])); setSelectedId(id); setPanel("edit"); }} remove={() => { setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "remove", id: block.id! }])); toast({ title: "Content removed", description: "Use Undo to restore it.", status: "info", duration: 2500 }); }} toggleHidden={() => { const nextHidden = !(block.hidden || block.styles?.hidden); update(block.id!, { hidden: nextHidden, ...(block.styles?.hidden && !nextHidden ? { styles: { ...block.styles, hidden: false } } : {}) }); }} move={position => setLinks(previous => moveBlockTo(previous, block.id!, position))} index={index} count={links.length} /></Box>)}</SortableContext>
        {!links.length && <Box py={10} px={5} border="1px dashed var(--bt-border)" borderRadius="12px" textAlign="center"><Heading size="sm">What would you like to share?</Heading><Text mt={2} fontSize="14px" color="var(--bt-ink-muted)">Start with a link, a document, or a way to receive payments.</Text><Button mt={4} h="44px" onClick={() => openAdd()}>Add your first content</Button></Box>}
        <InsertPoint add={() => openAdd()} />
        {profile && (
          <Box mt={2} p={4} border="1px solid var(--bt-border)" borderRadius="12px" bg="var(--bt-surface)" opacity={showOnChainScore ? 1 : 0.72}>
            <Flex justify="space-between" align="center" gap={2}>
              <Stack spacing={0.5}>
                <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                  OnChain Score
                </Text>
                <Text fontSize="12px" color="var(--bt-ink-muted)">
                  Displays your verified Base &amp; Ethereum on-chain reputation below blocks
                </Text>
              </Stack>
              <Switch
                size="sm"
                colorScheme="blue"
                aria-label="Show OnChain Score on page"
                isChecked={showOnChainScore}
                onChange={(e) => setShowOnChainScore(e.target.checked)}
              />
            </Flex>
          </Box>
        )}
      </Box>
      {wide && panel && <Box p={4} border="1px solid var(--bt-border)" bg="var(--bt-surface)" borderRadius="12px" minW={0} position="sticky" top={0}><Flex justify="flex-end"><IconButton aria-label="Close editor" variant="ghost" h="44px" icon={<RiCloseLine />} onClick={() => setPanel(null)} /></Flex>{panel === "add" ? picker : inspector}</Box>}
    </Grid>
    <Drawer isOpen={!wide && !!panel} onClose={() => setPanel(null)} placement="bottom" size="full"><DrawerOverlay /><DrawerContent bg="var(--bt-surface)" color="var(--bt-ink)" maxH="95dvh" borderTopRadius="16px"><DrawerHeader pr={12}>{panel === "add" ? "Add content" : "Edit content"}</DrawerHeader><DrawerCloseButton h="44px" w="44px" /><DrawerBody pb="calc(24px + env(safe-area-inset-bottom))">{panel === "add" ? picker : inspector}</DrawerBody></DrawerContent></Drawer>
    <DragOverlay>{dragLabel ? <Box p={4} bg="var(--bt-surface)" border="2px solid var(--bt-accent)" borderRadius="12px" boxShadow="lg">{dragLabel}</Box> : null}</DragOverlay>
  </DndContext>;
}
