/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { createRoot } from 'react-dom/client'
import { CanvasApp } from './canvas-app'
import './canvas.scss'

createRoot(document.getElementById('root')!).render(<CanvasApp />)
