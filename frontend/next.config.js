/*
 * SPDX-FileCopyrightText: 2022 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
const { isMockMode, isTestMode, isProfilingMode, isBuildTime } = require('./src/utils/test-modes')
const path = require('path')
const CopyWebpackPlugin = require('copy-webpack-plugin')
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: isProfilingMode
})

console.log('Node environment is', process.env.NODE_ENV)

if (isTestMode) {
  console.warn(`This build runs in test mode. This means:
 - No sandboxed iframe
 - Additional data-attributes for e2e tests added to DOM
 - Editor and renderer are running on the same origin
 - No frontend config caching
`)
}

if (isMockMode) {
  console.warn(`This build runs in mock mode. This means:
 - No real data. All API responses are mocked
 - No persistent data
 - No realtime editing
`)
}

if (isBuildTime) {
  console.warn(`This process runs in build mode. During build time this means:
 - Editor and Renderer base urls are '' (empty string)
 - No frontend config will be fetched
`)
}

if (isProfilingMode) {
  console.info('This build contains the bundle analyzer and profiling metrics.')
}

/** @type {import('@svgr/webpack').LoaderOptions} */
const svgrConfig = {
  svgoConfig: {
    plugins: [
      {
        name: 'preset-default',
        params: {
          overrides: {
            removeViewBox: false
          }
        }
      }
    ]
  }
}

/** @type {import('next').NextConfig} */
const rawNextConfig = {
  // @nodebook/* are workspace packages that ship raw TS/TSX (main -> src/index.ts),
  // so Next must transpile them rather than treat them as pre-built node_modules.
  transpilePackages: ['@nodebook/core', '@nodebook/react'],
  webpack: (config) => {
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: [
        {
          loader: '@svgr/webpack',
          options: svgrConfig
        }
      ]
    })

    const emojiPickerDataModulePath = path.dirname(require.resolve('emoji-picker-element-data/en/emojibase/data.json'))

    config.plugins.push(
      new CopyWebpackPlugin({
        patterns: [
          {
            from: emojiPickerDataModulePath,
            to: 'static/js/emoji-data.json'
          }
        ]
      })
    )

    // markdown-it v14 ships only .mjs files in lib/, but @types/markdown-it
    // and the markdown-it-plugins workspace use .js extensions for TypeScript
    // NodeNext compatibility. This alias tells webpack to also try .mjs when
    // a .js import can't be found.
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      '.js': ['.js', '.ts', '.mjs'],
      '.mjs': ['.mjs']
    }

    // tau-prolog's core.js optionally requires 'fs' and 'readline-sync' (which
    // needs 'child_process') for file-based consult and REPL.
    // In the browser we don't need these, so tell webpack to provide empty modules.
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      child_process: false
    }

    return config
  },
  reactStrictMode: false,
  redirects: () => {
    return Promise.resolve([
      // On small screens the editor at /n/ shows the raw text first, so phones get the reading view
      {
        source: '/',
        has: [{ type: 'header', key: 'user-agent', value: '.*(?:Mobi|Android).*' }],
        destination: '/s/tutorial',
        permanent: false
      },
      {
        source: '/',
        destination: '/n/tutorial',
        permanent: false
      }
    ])
  },
  rewrites: () => {
    const backendUrl = process.env.HD_INTERNAL_API_URL || 'http://localhost:3000'
    return Promise.resolve({
      beforeFiles: [
        // The nodeBook canvas (apps/nodebook-app) is copied to public/canvas by the Dockerfile
        {
          source: '/canvas',
          destination: '/canvas/canvas.html'
        },
        {
          source: '/realtime',
          destination: `${backendUrl}/realtime`
        },
        {
          source: '/uploads/:path*',
          destination: `${backendUrl}/uploads/:path*`
        },
        {
          source: '/public/:path*',
          destination: `${backendUrl}/public/:path*`
        }
      ]
    })
  },
  typescript: {
    ignoreBuildErrors: true
  },
  output: 'standalone',
  swcMinify: true,
  experimental: {
    outputFileTracingRoot: path.join(__dirname, '../')
  },
  productionBrowserSourceMaps: false
}
const completeNextConfig = withBundleAnalyzer(rawNextConfig)

module.exports = completeNextConfig
