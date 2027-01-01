'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CameraId, CameraStatus } from './types';

const ACCOUNT = { nanit: 'Nanit', ring: 'Ring' } as const;

async function send(method: string, url: string, body?: unknown): Promise<{ data: Record<string, unknown> | null; problem: string | null }> {
  const res = await fetch(url, {
    method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => null);
  const data = await res?.json().catch(() => null) ?? null;
  if (res?.ok) return { data, problem: null };
  return { data, problem: typeof data?.error === 'string' ? data.error : 'Something went wrong. Try again.' };
}

/** Signs in to the Nanit or Ring account, picks the camera, or forgets the account. */
export function CameraSetupDialog({ camera, status, onChanged, onClose }: {
  camera: CameraId;
  status: CameraStatus;
  onChanged: () => void;
  onClose: () => void;
}) {
  const account = ACCOUNT[camera];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [asked, setAsked] = useState<{ prompt: string; mfaToken?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const signedIn = status.connected && !status.needsSignIn;

  const run = async (method: string, url: string, body?: unknown) => {
    setBusy(true);
    setProblem(null);
    const answer = await send(method, url, body);
    setBusy(false);
    setProblem(answer.problem);
    return answer;
  };

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    const { data, problem: failed } = await run('POST', '/api/cameras', {
      camera, email, password, ...(asked ? { code, mfaToken: asked.mfaToken } : {}),
    });
    if (failed || !data) return;
    if (typeof data.needsCode === 'string') {
      setAsked({ prompt: data.needsCode, mfaToken: typeof data.mfaToken === 'string' ? data.mfaToken : undefined });
      setCode('');
      return;
    }
    onChanged();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{signedIn ? `${account} camera` : `Sign in to ${account}`}</DialogTitle>
          <DialogDescription>
            {signedIn
              ? 'Signed-in family members can watch, and so can the screens a parent has allowed.'
              : `Prism uses the password once and does not keep it. It saves the sign-in ${account} gives back, encrypted.`}
          </DialogDescription>
        </DialogHeader>

        {signedIn ? (
          <div className="space-y-4">
            {status.choices.length > 1 && (
              <div role="radiogroup" aria-label="Which camera to show" className="space-y-2">
                {status.choices.map((choice) => (
                  <Button key={choice.id} role="radio" aria-checked={choice.id === status.chosenId} disabled={busy}
                    variant={choice.id === status.chosenId ? 'default' : 'outline'} className="h-12 w-full justify-start"
                    onClick={async () => {
                      if (!(await run('PATCH', '/api/cameras', { camera, id: choice.id })).problem) onChanged();
                    }}>
                    {choice.name}
                  </Button>
                ))}
              </div>
            )}
            <Button variant="outline" className="h-12 w-full" disabled={busy} onClick={async () => {
              if ((await run('DELETE', `/api/cameras?camera=${camera}`)).problem) return;
              onChanged();
              onClose();
            }}>
              Sign out of {account}
            </Button>
            <Button variant="outline" className="h-12 w-full" disabled={busy} onClick={async () => {
              if ((await run('DELETE', '/api/cameras/screen')).problem) return;
              onChanged();
              onClose();
            }}>
              Take the cameras off every screen
            </Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={signIn}>
            {asked ? (
              <div className="space-y-2">
                <Label htmlFor="camera-code">{asked.prompt}</Label>
                <Input id="camera-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric"
                  autoComplete="one-time-code" className="h-12" autoFocus />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="camera-email">{account} email</Label>
                  <Input id="camera-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" className="h-12" autoFocus />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="camera-password">{account} password</Label>
                  <Input id="camera-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" className="h-12" />
                </div>
              </>
            )}
            <Button type="submit" className="h-12 w-full" disabled={busy || (asked ? !code.trim() : !email.trim() || !password)}>
              {busy ? 'Signing in' : asked ? 'Finish' : 'Sign in'}
            </Button>
          </form>
        )}
        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      </DialogContent>
    </Dialog>
  );
}
