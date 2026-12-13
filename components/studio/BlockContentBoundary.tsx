import React from "react";
import { Box } from "@chakra-ui/react";

/** Broken/unsupported rich documents must never take down the editor or overwrite data. */
export default class BlockContentBoundary extends React.Component<{ children: React.ReactNode; content: unknown }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: { content: unknown }) {
    if (this.state.failed && previous.content !== this.props.content) this.setState({ failed: false });
  }
  render() {
    return this.state.failed
      ? <Box role="status" p={3}>This document format could not be displayed. Its content is preserved.</Box>
      : this.props.children;
  }
}
