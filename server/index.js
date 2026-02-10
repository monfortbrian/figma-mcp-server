import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import fs from 'fs/promises';
import path from 'path';

const TOKENS_PATH =
  process.env.FIGMA_TOKENS_PATH ||
  path.join(process.cwd(), '..', 'tokens', 'design-tokens.json');

class FigmaMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'figma-design-tokens',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      },
    );

    this.setupHandlers();
  }

  setupHandlers() {
    // List available resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: 'figma://tokens',
          name: 'Design Tokens',
          description: 'All design tokens from Figma',
          mimeType: 'application/json',
        },
      ],
    }));

    // Read tokens
    this.server.setRequestHandler(
      ReadResourceRequestSchema,
      async (request) => {
        if (request.params.uri === 'figma://tokens') {
          const tokens = await this.loadTokens();
          return {
            contents: [
              {
                uri: request.params.uri,
                mimeType: 'application/json',
                text: JSON.stringify(tokens, null, 2),
              },
            ],
          };
        }
        throw new Error(`Unknown resource: ${request.params.uri}`);
      },
    );

    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'get_design_tokens',
          description: 'Get all design tokens from Figma',
          inputSchema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: ['colors', 'typography', 'spacing', 'brand', 'all'],
                description: 'Token category to retrieve',
              },
            },
          },
        },
        {
          name: 'get_color_palette',
          description:
            'Get color palette with all shades for a specific color or all colors',
          inputSchema: {
            type: 'object',
            properties: {
              colorName: {
                type: 'string',
                description:
                  'Color name (indigo, purple, green, red, blue, orange, slate, white, black) or "all" for all colors',
              },
            },
          },
        },
        {
          name: 'generate_css_variables',
          description: 'Generate CSS variables from design tokens',
          inputSchema: {
            type: 'object',
            properties: {
              prefix: {
                type: 'string',
                description: 'Prefix for CSS variables (default: --)',
              },
            },
          },
        },
        {
          name: 'generate_tailwind_config',
          description: 'Generate Tailwind config from design tokens',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'generate_shadcn_theme',
          description: 'Generate shadcn/ui theme configuration',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
      ],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case 'get_design_tokens':
          return await this.getDesignTokens(args.category || 'all');
        case 'get_color_palette':
          return await this.getColorPalette(args.colorName);
        case 'generate_css_variables':
          return await this.generateCSSVariables(args.prefix || '--');
        case 'generate_tailwind_config':
          return await this.generateTailwindConfig();
        case 'generate_shadcn_theme':
          return await this.generateShadcnTheme();
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });
  }

  async loadTokens() {
    try {
      const data = await fs.readFile(TOKENS_PATH, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Error loading tokens:', error);
      console.error('Attempted path:', TOKENS_PATH);
      return {};
    }
  }

  async getDesignTokens(category) {
    const tokens = await this.loadTokens();

    if (category === 'all') {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(tokens, null, 2),
          },
        ],
      };
    }

    // Filter by category
    const filtered = Object.entries(tokens).reduce((acc, [key, value]) => {
      if (key.toLowerCase().includes(category.toLowerCase())) {
        acc[key] = value;
      }
      return acc;
    }, {});

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(filtered, null, 2),
        },
      ],
    };
  }

  async getColorPalette(colorName) {
    const tokens = await this.loadTokens();

    const colors = tokens.brand?.color || {};

    let data;
    if (!colorName || colorName === 'all') {
      data = colors;
    } else {
      data = colors[colorName] || {};
    }

    // Format the output nicely
    let formattedOutput = '';

    if (Object.keys(data).length === 0) {
      formattedOutput =
        'No colors found. Available color names: ' +
        Object.keys(colors).join(', ');
    } else {
      // If showing all colors
      if (!colorName || colorName === 'all') {
        for (const [colorName, shades] of Object.entries(data)) {
          formattedOutput += `\n**${colorName.charAt(0).toUpperCase() + colorName.slice(1)}:**\n`;
          for (const [shade, colorData] of Object.entries(shades)) {
            const hexValue = colorData.value || colorData.$value || 'N/A';
            formattedOutput += `  ${shade}: ${hexValue}\n`;
          }
        }
      } else {
        // If showing specific color
        formattedOutput += `**${colorName.charAt(0).toUpperCase() + colorName.slice(1)}:**\n`;
        for (const [shade, colorData] of Object.entries(data)) {
          const hexValue = colorData.value || colorData.$value || 'N/A';
          formattedOutput += `  ${shade}: ${hexValue}\n`;
        }
      }
    }

    return {
      content: [
        {
          type: 'text',
          text: formattedOutput.trim(),
        },
      ],
    };
  }

  async generateCSSVariables(prefix) {
    const tokens = await this.loadTokens();
    let css = ':root {\n';

    const flattenTokens = (obj, parentKey = '') => {
      Object.entries(obj).forEach(([key, value]) => {
        const tokenKey = parentKey ? `${parentKey}-${key}` : key;

        if (
          typeof value === 'object' &&
          value !== null &&
          !value.value &&
          !value.$value
        ) {
          flattenTokens(value, tokenKey);
        } else {
          const tokenValue = value.value || value.$value || value;
          css += `  ${prefix}${tokenKey}: ${tokenValue};\n`;
        }
      });
    };

    flattenTokens(tokens);
    css += '}\n';

    return {
      content: [
        {
          type: 'text',
          text: css,
        },
      ],
    };
  }

  async generateTailwindConfig() {
    const tokens = await this.loadTokens();

    const config = {
      theme: {
        extend: {
          colors: {},
          spacing: {},
          fontSize: {},
          borderRadius: {},
        },
      },
    };

    // Parse brand colors
    if (tokens.brand?.color) {
      Object.entries(tokens.brand.color).forEach(([colorName, shades]) => {
        if (typeof shades === 'object') {
          config.theme.extend.colors[colorName] = {};
          Object.entries(shades).forEach(([shade, colorData]) => {
            config.theme.extend.colors[colorName][shade] =
              colorData.value || colorData.$value || colorData;
          });
        }
      });
    }

    // Parse spacing
    if (tokens.spacing) {
      Object.entries(tokens.spacing).forEach(([key, value]) => {
        config.theme.extend.spacing[key] = value.value || value.$value || value;
      });
    }

    // Parse font sizes
    if (tokens.font?.body) {
      Object.entries(tokens.font.body).forEach(([key, data]) => {
        if (data.value?.fontSize) {
          config.theme.extend.fontSize[key] = `${data.value.fontSize}px`;
        }
      });
    }

    return {
      content: [
        {
          type: 'text',
          text: `module.exports = ${JSON.stringify(config, null, 2)}`,
        },
      ],
    };
  }

  async generateShadcnTheme() {
    const tokens = await this.loadTokens();

    const theme = {
      cssVars: {
        light: {
          background: tokens.brand?.color?.white?.value || '#ffffff',
          foreground: tokens.brand?.color?.black?.value || '#000000',
          primary: tokens.brand?.color?.indigo?.['500']?.value || '#6366f1ff',
          'primary-foreground': '#ffffff',
          secondary: tokens.brand?.color?.slate?.['100']?.value || '#e0e3e8ff',
          'secondary-foreground':
            tokens.brand?.color?.slate?.['900']?.value || '#000000',
          muted: tokens.brand?.color?.slate?.['100']?.value || '#e0e3e8ff',
          'muted-foreground':
            tokens.brand?.color?.slate?.['500']?.value || '#737b86ff',
          border: tokens.brand?.color?.slate?.['200']?.value || '#d0d4dcff',
          input: tokens.brand?.color?.slate?.['200']?.value || '#d0d4dcff',
          ring: tokens.brand?.color?.indigo?.['500']?.value || '#6366f1ff',
          radius: '0.5rem',
        },
      },
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(theme, null, 2),
        },
      ],
    };
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Figma Design Tokens MCP Server running on stdio');
    console.error('Tokens path:', TOKENS_PATH);
  }
}

const server = new FigmaMCPServer();
server.run().catch(console.error);
