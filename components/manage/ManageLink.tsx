import { blockValidationErrors } from "core/lib/blocks/model";
import {
  Box,
  IconButton,
  Accordion,
  AccordionItem,
  Tooltip,
  AccordionButton,
  AccordionIcon,
  AccordionPanel,
  Button,
  Flex,
  Input,
  Textarea,
  InputRightElement,
  InputGroup,
  useMediaQuery,
  useColorMode,
  Text,
  Stack,
  Badge,
  ButtonGroup,
  useToast,
} from "@chakra-ui/react";
import { SortableHandle } from "react-sortable-hoc";
import { MdOutlineDragIndicator } from "react-icons/md";
import {
  RiCheckLine,
  RiFileCopy2Line,
  RiUploadCloudLine,
} from "react-icons/ri";
import React, { useEffect, useState } from "react";
import { capFirstLetter } from "core/utils";
import { ImageLink, Link } from "components/Profile";
import {
  AVAILABLE_LINKS,
  EXAMPLE_LINK_URLS,
  IPFS_IMAGE_URI,
  IPFS_URLS,
  OPENSEA_URL,
} from "core/utils/constants";
import { LinkIcon } from "components/logos";
import { Styles, CustomLink } from "types";
import NftLink from "components/Profile/NftLink";
import { useAtom, useAtomValue } from "jotai";
import SelectOptionButton from "./SelectOptionButton";
import WalletInput from "./WalletInput";
import Donate from "components/Profile/Donate";
import Pay from "components/Profile/Pay";
import { useLineIconsAtom } from "core/atoms";
import IconPicker from "./IconPicker";
import ManageSimpleLink from "./ManageSimpleLink";
import ManageUpload from "./ManageUpload";
import ManageDonate from "./ManageDonate";
import ManageNftGallery from "./ManageNftGallery";
import ManageNftSlider from "./ManageNftSlider";
import ManageEmbedLink from "./ManageEmbedLink";
import ManageBlock from "./ManageBlock";
import axios from "axios";
import ManagePSNProfile from "./ManagePSNProfile";
import SettingsButton from "./SettingButton";
import ManageTokenChart from "./ManageTokenChart";
import ManageImageLink from "./ManageImageLink";
import ManageHeading from "./ManageHeading";
import ManageNftLink from "./ManageNftLink";
import ManageDocument from "./ManageDocument";

const DragHandle = SortableHandle(() => (
  <span>
    <MdOutlineDragIndicator size="22" />
  </span>
));

interface Props {
  type: string;
  title: string;
  url: string;
  id: string;
  icon: JSX.Element;
  image?: string;
  content?: string;
  styles?: Styles;
  onChange: (id: string, patch: Partial<CustomLink>) => void;
  removeUrl?: any;
  inspector?: boolean;
}

export default function ManageLink({
  type,
  icon,
  title,
  url,
  image,
  content,
  styles,
  onChange,
  id,
  removeUrl,
  inspector = false,
}: Props) {
  const { colorMode } = useColorMode();
  const [notMobile] = useMediaQuery("(min-width: 800px)");
  const _title = title || "";
  const _url = url || "";
  const _content = content;
  const _image = image;
  const _styles = styles;
  const [hydratedContent, setHydratedContent] = useState<string>();
  const _loadedContent = content?.startsWith("ipfs://") ? hydratedContent : content;
  const setTitle = (value: string) => onChange(id, { title: value });
  const setURL = (value: string) => onChange(id, { url: value });
  const setContent = (value: string) => onChange(id, { content: value });
  const setImage = (value: string) => onChange(id, { image: value });
  const setStyles = (value: Styles) => onChange(id, { styles: value });
  const setLoadedContent = setContent;
  const lineIcons = useAtomValue(useLineIconsAtom);
  const reg = AVAILABLE_LINKS.find((e) => e.type === type)?.reg ?? "";

  useEffect(() => {
    let cancelled = false;
    async function getContent() {
      const cidPath = content?.slice(7);
      if (!cidPath) return;
      for (const gateway of IPFS_URLS) {
        try {
          const result = await axios.get(gateway + cidPath);
          if (!cancelled && result.status === 200) {
            setHydratedContent(typeof result.data === "string" ? result.data : JSON.stringify(result.data));
            return;
          }
        } catch {
          // Try next IPFS gateway
        }
      }
    }

    if (content?.startsWith("ipfs://")) {
      setHydratedContent(undefined);
      getContent();
    }
    return () => {
      cancelled = true;
    };
  }, [content]);

  const toast = useToast();

  const form = <>

                {blockValidationErrors([{ type, title: _title, url: _url, image: _image || "", content: _content || "", styles: _styles }]).map(error => <Text key={error} role="alert" color="red.300" fontSize="13px">{error}</Text>)}
                <Stack gap={4}>
                  <Text as="label" htmlFor={`block-title-${id}`} fontSize="13px" fontWeight="600">Title</Text>
                  <Input
                    id={`block-title-${id}`}
                    aria-label="Content title"
                    size="md"
                    value={_title}
                    variant="outline"
                    mt={0}
                    placeholder={`Enter ${capFirstLetter(type)} Title/Heading`}
                    fontWeight="500"
                    onChange={(e) => setTitle(e.currentTarget.value)}
                    //onChange={(e) => setUrl(title.toLowerCase(),e.currentTarget.value)}
                  />

                  { type.indexOf("heading") >= 0 && (
                    <ManageHeading
                      type={type}
                      url={_url}
                      setUrl={setURL}
                      styles={_styles}
                      title={title}
                      setStyles={setStyles}
                      preview
                    />
                  )}

                  {
                    (type.includes("simple link") ||
                      type.includes("video") ||
                      type.includes("tweet") ||
                      type.includes("farcaster cast") ||
                      type.includes("twitter") ||
                      type.includes("soundcloud")) && (
                      <ManageSimpleLink
                        type={type}
                        url={_url}
                        setUrl={setURL}
                        styles={_styles}
                        setStyles={setStyles}
                      />
                    )}

                  { type.includes("image") && (
                    <ManageImageLink
                      type={type}
                      url={_url}
                      setUrl={setURL}
                      setImage={setImage}
                      image={_image}
                      styles={_styles}
                      setStyles={setStyles}
                    />
                  )}

                  {
                    (type.includes("youtube") ||
                      type.includes("tweet") ||
                      type.includes("farcaster cast") ||
                      type.includes("twitter") ||
                      type.includes("soundcloud")) &&
                    RegExp(reg).test(_url) && (
                      <Link
                        type={type}
                        title={_title}
                        url={_url}
                        styles={_styles}
                        content={_content}
                        image={_image}
                      />
                    )}

                  { type.includes("pdf") && (
                    <ManageDocument
                      type={type}
                      url={_url}
                      setUrl={setURL}
                      setImage={setImage}
                      image={_image}
                      styles={_styles}
                      setStyles={setStyles}
                    />
                  )}

                  {(type.includes("simple link") ||
                    type.includes("image") ||
                    type.includes("pdf")) && (
                    <>
                      {(_image || _url) && (
                        <Link
                          type={type}
                          key={
                            type === "simple link"
                              ? _title + "-" + String(_styles?.icon)
                              : _title + "-" + type
                          }
                          title={_title ? _title : capFirstLetter(type)}
                          icon={
                            <LinkIcon
                              key={
                                type === "simple link"
                                  ? _title + "-" + String(_styles?.icon)
                                  : _title + "-" + type
                              }
                              type={
                                type === "simple link"
                                  ? String(_styles?.icon)
                                  : type
                              }
                              line={lineIcons}
                              size={
                                String(_styles?.icon).includes(IPFS_IMAGE_URI)
                                  ? _styles?.size
                                  : _styles?.size === "sm"
                                  ? "24px"
                                  : _styles?.size === "lg"
                                  ? "36px"
                                  : "28px"
                              }
                            />
                          }
                          url={String(_url)}
                          image={String(_image)}
                          styles={_styles}
                        />
                      )}
                    </>
                  )}

                  {
                    _loadedContent &&
                    type.indexOf("nft link") >= 0 && (
                      <>
                        <ManageNftLink
                          type={type}
                          url={_url}
                          setUrl={setURL}
                          title={_title}
                          setContent={setLoadedContent}
                          image={_image}
                          content={_loadedContent}
                          styles={_styles}
                          setStyles={setStyles}
                        />
                      </>
                    )}

                  { type.indexOf("text") >= 0 && (
                    <Textarea
                      minW={0} w="100%"
                      my={4}
                      rows={5}
                      maxLength={500}
                      placeholder={"Simple Text ..."}
                      size="lg"
                      bg={
                        "var(--bt-surface)"
                      }
                      variant="outline"
                      border="none"
                      resize={"none"}
                      value={_content}
                      onChange={(e) => setContent(e.currentTarget.value)}
                    />
                  )}

                  {
                    (type.includes("donate") || type.includes("pay")) && (
                      <ManageDonate
                        title={_title}
                        type={type}
                        content={String(_content)}
                        setContent={setContent}
                        setStyles={setStyles}
                        styles={_styles ? _styles : {}}
                      />
                    )}

                  { (!content?.startsWith("ipfs://") || _loadedContent) && type.includes("block") && (
                    <ManageBlock
                      title={_title}
                      type={type}
                      content={String(_loadedContent)}
                      setContent={setLoadedContent}
                      setStyles={setStyles}
                      styles={_styles ? _styles : {}}
                    />
                  )}

                  {
                    _loadedContent &&
                    type.includes("psn profile") && (
                      <ManagePSNProfile
                        title={_title}
                        type={type}
                        content={String(_loadedContent)}
                        setContent={setLoadedContent}
                        setStyles={setStyles}
                        styles={_styles ? _styles : {}}
                      />
                    )}

                  { type.includes("nft gallery") && (
                    <ManageNftGallery
                      title={_title}
                      type={type}
                      content={String(_content)}
                      setContent={setContent}
                      setStyles={setStyles}
                      styles={_styles ? _styles : {}}
                    />
                  )}

                  { type.includes("nft slider") && (
                    <ManageNftSlider
                      title={_title}
                      type={type}
                      content={String(_content)}
                      setContent={setContent}
                      setStyles={setStyles}
                      styles={_styles ? _styles : {}}
                    />
                  )}

                  { type.includes("embed") && (
                    <ManageEmbedLink
                      title={title}
                      type={type}
                      url={_url}
                      setUrl={setURL}
                      styles={_styles ? _styles : {}}
                      setStyles={setStyles}
                    />
                  )}

                  {
                    _loadedContent &&
                    type.includes("token chart") && (
                      <ManageTokenChart
                        title={title}
                        type={type}
                        url={_url}
                        content={String(_loadedContent)}
                        setContent={setLoadedContent}
                        setUrl={setURL}
                        styles={_styles ? _styles : {}}
                        setStyles={setStyles}
                      />
                    )}

                  <Flex gap={2} width="100%" align="center" justify="space-between">
                    <Text fontSize="12px" color="var(--bt-ink-muted)">Changes update your draft</Text>
                    {!inspector && <Button onClick={() => removeUrl(id)}>Remove</Button>}
                  </Flex>
                </Stack>

  </>;
  if (inspector) return <Box minW={0} w="100%">{form}</Box>;

  return (
    <>
      <Accordion
        allowToggle
        allowMultiple={false}
        borderRadius={10}
        minWidth={"100%"}
        size="lg"
        backgroundColor={
          "var(--bt-surface)"
        }
        display={"flex"}
        flexGrow={1}
      >
        <AccordionItem border={0} borderRadius={10} width={"100%"}>
          {({ isExpanded }) => (
            <>
              <AccordionButton
                minWidth={"100%"}
                as={Button}
                height={"52px"}
                _expanded={{ bgColor: "var(--bt-surface-2)" }}
              >
                <Flex
                  gap={2}
                  alignItems={"center"}
                  textAlign="left"
                  width={"100%"}
                >
                  <DragHandle />
                  {icon}
                  <Stack display={"flex"} flex={1} gap={0}>
                    <Text fontWeight="600" m={0}>
                      {_title.length > 20
                        ? _title.slice(0, 20) + " ..."
                        : _title}
                    </Text>
                    <Text fontSize="xs" mt={"0px !important"}>
                      {capFirstLetter(type)}
                    </Text>
                  </Stack>
                  <AccordionIcon />
                </Flex>
              </AccordionButton>

              <AccordionPanel pb={4} minWidth="100%">{form}</AccordionPanel>

            </>
          )}
        </AccordionItem>
      </Accordion>
    </>
  );
}
