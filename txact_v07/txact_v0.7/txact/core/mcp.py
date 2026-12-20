"""Lightweight MCP tool protocol adapter and Plugin/Skill extension registry."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List


@dataclass
class MCPTool:
    """Minimal Model Context Protocol tool descriptor."""

    name: str
    description: str
    input_schema: Dict[str, Any]
    handler: Callable[[Dict[str, Any]], Dict[str, Any]]
    read_only: bool = True

    def to_manifest(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "inputSchema": self.input_schema,
            "annotations": {"readOnlyHint": self.read_only},
        }


@dataclass
class TxPlugin:
    """Plugin/Skill bundle analogous to Cordis/dsh reversible registrations."""

    name: str
    version: str
    tools: List[MCPTool] = field(default_factory=list)


class MCPRegistry:
    """Reversible plugin and MCP tool registry with clean unload semantics."""

    def __init__(self) -> None:
        self._plugins: Dict[str, TxPlugin] = {}
        self._tools: Dict[str, MCPTool] = {}

    def register_plugin(self, plugin: TxPlugin) -> None:
        self._plugins[plugin.name] = plugin
        for tool in plugin.tools:
            self._tools[tool.name] = tool

    def unload_plugin(self, plugin_name: str) -> bool:
        plugin = self._plugins.pop(plugin_name, None)
        if not plugin:
            return False
        for tool in plugin.tools:
            self._tools.pop(tool.name, None)
        return True

    def list_tools(self) -> List[Dict[str, Any]]:
        return [t.to_manifest() for t in sorted(self._tools.values(), key=lambda x: x.name)]

    def call_tool(self, name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        if name not in self._tools:
            raise KeyError(f"Unknown MCP tool: {name}")
        return self._tools[name].handler(arguments)
