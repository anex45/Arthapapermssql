import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import { workspaceBll } from '../bll/workspace.bll.ts';

export class WorkspaceController {
  async coach(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.getCoachReport(uid));
  }

  async portfolio(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.getPortfolioAnalytics(uid));
  }

  async listAlerts(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.listAlerts(uid));
  }

  async createAlert(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const out = await workspaceBll.createAlert(
      uid,
      String(req.body?.symbol || ''),
      String(req.body?.condition_type || 'PRICE_ABOVE'),
      Number(req.body?.threshold ?? 0),
      String(req.body?.note || '')
    );
    res.status(out.status).json(out.body);
  }

  async updateAlert(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const out = await workspaceBll.updateAlert(
      uid,
      Number(req.params.id),
      req.body?.active !== undefined ? Boolean(req.body.active) : undefined,
      Boolean(req.body?.reset)
    );
    if (!out) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    res.json(out);
  }

  async deleteAlert(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.deleteAlert(uid, Number(req.params.id)));
  }

  async reportsSummary(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.getReportsSummary(uid));
  }

  async reportsCsv(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const result = await workspaceBll.buildCsvReport(uid, String(req.params.kind));
    if (!result) {
      res.status(404).json({ error: 'Unknown CSV report kind' });
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.csv);
  }

  async challenges(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.getChallenges(uid));
  }

  exportSourceZip(_req: Request, res: Response) {
    const { buffer, fileCount } = workspaceBll.getSourceArchive();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="arthapaper-source.zip"');
    res.setHeader('X-Archive-Files', String(fileCount));
    res.send(buffer);
  }

  exportDoc(req: Request, res: Response) {
    const docName = String(req.params.docName || '');
    const doc = workspaceBll.getDocumentationFile(docName);
    if (!doc) {
      res.status(404).json({ error: 'Unknown documentation file.' });
      return;
    }
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${docName}"`);
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(doc.content);
  }

  exportPythonArtifact(req: Request, res: Response) {
    const artifact = workspaceBll.getPythonExportFile(String(req.params.kind));
    if (!artifact) {
      res.status(404).json({ error: 'Unknown export file' });
      return;
    }
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
    }
    res.setHeader('Content-Type', artifact.mime);
    res.send(artifact.content);
  }

  async listWatchlists(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.listWatchlists(uid));
  }

  async createWatchlist(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const created = await workspaceBll.createWatchlist(
      uid,
      String(req.body?.name || ''),
      String(req.body?.description || ''),
      Array.isArray(req.body?.symbols) ? req.body.symbols : []
    );
    if (!created) {
      res.status(400).json({ error: 'Watchlist name is required.' });
      return;
    }
    res.json(created);
  }

  async updateWatchlist(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const updated = await workspaceBll.updateWatchlist(uid, Number(req.params.id), (req.body || {}) as Record<string, unknown>);
    if (!updated) {
      res.status(404).json({ error: 'Watchlist not found.' });
      return;
    }
    res.json(updated);
  }

  async deleteWatchlist(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.deleteWatchlist(uid, Number(req.params.id)));
  }

  async screener(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.runScreener(uid));
  }

  async listPlaybook(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.listPlaybookNotes(uid));
  }

  async createPlaybook(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const created = await workspaceBll.createPlaybookNote(uid, (req.body || {}) as Record<string, unknown>);
    if (!created) {
      res.status(400).json({ error: 'Title and note content are required.' });
      return;
    }
    res.json(created);
  }

  async updatePlaybook(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const updated = await workspaceBll.updatePlaybookNote(uid, Number(req.params.id), (req.body || {}) as Record<string, unknown>);
    if (!updated) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    res.json(updated);
  }

  async deletePlaybook(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.deletePlaybookNote(uid, Number(req.params.id)));
  }

  async listRoutines(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.listRoutines(uid));
  }

  async createRoutine(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const created = await workspaceBll.createRoutine(uid, (req.body || {}) as Record<string, unknown>);
    if (!created) {
      res.status(400).json({ error: 'Checklist title is required.' });
      return;
    }
    res.json(created);
  }

  async updateRoutine(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const updated = await workspaceBll.updateRoutine(uid, Number(req.params.id), Boolean(req.body?.completed));
    if (!updated) {
      res.status(404).json({ error: 'Routine item not found.' });
      return;
    }
    res.json(updated);
  }

  async deleteRoutine(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.deleteRoutine(uid, Number(req.params.id)));
  }

  async resetRoutines(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await workspaceBll.resetRoutines(uid));
  }
}

export const workspaceController = new WorkspaceController();
