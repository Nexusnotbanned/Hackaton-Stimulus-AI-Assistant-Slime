import { ChangeDetectionStrategy, Component, inject, signal, computed, HostListener } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { AiFilterService } from './ai-filter.service';

interface ChatMessage {
  id: number;
  sender: 'me' | 'other';
  original: string;
  filtered: string;
  wasModified: boolean;
  filterType?: 'incoming' | 'outgoing' | 'inclusivity';
  isProcessing?: boolean;
}

type ToggleAction = 'master' | 'incoming' | 'outgoing' | 'inclusivity' | null;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: `
    <main class="h-screen w-full bg-[#0a0a0a] text-gray-200 flex flex-col font-sans relative overflow-hidden">
      
      <!-- Stray Notification Toast -->
      @if (strayNotification()) {
        <div class="fixed top-6 left-1/2 -translate-x-1/2 bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl z-[100] flex items-center gap-3 animate-[bounce_1s_ease-in-out]">
          <span class="material-symbols-outlined">psychology</span>
          <p class="text-sm font-bold">{{ strayNotification() }}</p>
        </div>
      }

      <!-- Header -->
      <header class="flex items-center justify-between p-4 bg-[#121212] border-b border-white/5 z-10">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center font-bold text-xl text-white shadow-lg shadow-indigo-500/20">
            SEA
          </div>
          <div>
            <h1 class="text-xl font-bold text-white tracking-wide">Global Chat - SEA Server</h1>
            <div class="flex items-center gap-2 text-sm text-emerald-500">
              <div class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              1,342 Players Online
            </div>
          </div>
        </div>
      </header>

      <!-- Chat Area -->
      <div class="flex-1 overflow-y-auto p-6 flex flex-col gap-2">
        @if (chatMessages().length === 0) {
          <div class="h-full flex flex-col items-center justify-center text-gray-500 space-y-4 opacity-70">
            <span class="material-symbols-outlined text-4xl">chat_bubble</span>
            <p class="text-lg">Welcome to the SEA Server Global Chat.</p>
            <p class="text-sm">Keep it clean, or StimFix AI will step in!</p>
          </div>
        } @else {
          @for (msg of chatMessages(); track msg.id) {
            <div class="group flex flex-col max-w-3xl" [class.self-end]="msg.sender === 'me'" [class.items-end]="msg.sender === 'me'">
              <span class="text-xs text-gray-500 mb-1 px-1">
                {{ msg.sender === 'me' ? 'You' : 'ToxicPlayer99' }}
              </span>
              
              <div class="px-4 py-2.5 rounded-2xl relative"
                   [class.bg-emerald-600]="msg.sender === 'me'"
                   [class.text-white]="msg.sender === 'me'"
                   [class.bg-[#1a1a1a]]="msg.sender === 'other'"
                   [class.text-gray-200]="msg.sender === 'other'"
                   [class.border]="msg.sender === 'other'"
                   [class.border-white/10]="msg.sender === 'other'">
                
                @if (msg.isProcessing) {
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined animate-spin text-sm">sync</span>
                    <span class="text-sm opacity-80">Filtering...</span>
                  </div>
                } @else {
                  <p class="text-sm leading-relaxed">{{ getDisplayText(msg) }}</p>
                  
                  @if (msg.wasModified && getDisplayText(msg) !== msg.original) {
                    <div class="absolute -top-8 left-0 w-max opacity-0 group-hover:opacity-100 transition-opacity bg-black text-white text-xs px-3 py-1.5 rounded shadow-xl z-20 pointer-events-none border border-white/10">
                      Original: {{ msg.original }}
                    </div>
                    <span class="absolute -top-2 -right-2 bg-[#121212] text-emerald-500 border border-white/10 rounded-full p-0.5 shadow-sm" title="Filtered by AI">
                      <span class="material-symbols-outlined text-[14px] block">auto_awesome</span>
                    </span>
                  }
                }
              </div>
            </div>
          }
        }
      </div>

      <!-- Footer Input -->
      <div class="p-4 bg-[#121212] border-t border-white/5 relative z-10">
        <div class="max-w-5xl mx-auto w-full relative">
          
          <!-- Filter Status Indicator -->
          <div class="absolute -top-8 left-2 flex items-center gap-2 text-xs font-medium transition-colors"
               [class.text-emerald-500]="isMasterActive() && filterOutgoing()"
               [class.text-gray-500]="!(isMasterActive() && filterOutgoing())">
            <span class="material-symbols-outlined text-sm">shield</span>
            <span>{{ (isMasterActive() && filterOutgoing()) ? 'Outgoing filter active' : 'Outgoing filter disabled' }}</span>
          </div>

          <div class="flex gap-3 items-center">
            <input 
              type="text" 
              [formControl]="chatInput"
              (keyup.enter)="sendMessage('me')"
              placeholder="Type a message..." 
              class="flex-1 bg-[#0a0a0a] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-gray-600"
            >
            <button (click)="sendMessage('me')" [disabled]="!chatInput.value || isProcessing()" class="bg-white/5 hover:bg-white/10 disabled:opacity-50 disabled:hover:bg-white/5 p-3 rounded-xl transition-colors flex items-center justify-center">
              <span class="material-symbols-outlined text-gray-400">send</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Stimulus Video Overlay -->
      @if (focusStimulusEnabled()) {
        <div class="fixed bottom-6 left-6 w-80 h-48 bg-[#1a1a1a] border border-white/10 rounded-2xl shadow-2xl z-40 flex flex-col overflow-hidden animate-[bounce_0.5s_ease-out]"
             style="resize: both; min-width: 280px; min-height: 160px; max-width: 90vw; max-height: 90vh; padding-bottom: 12px;">
          <!-- Header -->
          <div class="bg-[#121212] p-3 flex justify-between items-center border-b border-white/10 z-10">
            <div class="flex items-center gap-2 text-indigo-400">
              <span class="material-symbols-outlined text-sm">smart_display</span>
              <span class="text-xs font-bold">Focus Stimulus</span>
            </div>
            <button (click)="focusStimulusEnabled.set(false)" class="text-gray-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 rounded-full p-1 flex items-center justify-center">
              <span class="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
          <!-- Video -->
          <div class="flex-1 bg-black relative overflow-hidden">
            <!-- Calming ASMR / Satisfying video for overstimulation -->
            <iframe 
              class="absolute inset-0 w-full h-full"
              src="https://www.youtube.com/embed/1-tEwL0Y2Zg?autoplay=1&mute=0&loop=1&playlist=1-tEwL0Y2Zg&controls=1&showinfo=0&rel=0&modestbranding=1" 
              frameborder="0" 
              allow="autoplay; encrypted-media" 
              allowfullscreen>
            </iframe>
          </div>
        </div>
      }

      <!-- Floating Assistant Button -->
      <button (click)="toggleSettings()" class="fixed bottom-6 right-6 z-50 transition-all hover:scale-105 flex items-center justify-center"
              [class.size-14]="assistantIcon() === 'shield'"
              [class.bg-emerald-500]="assistantIcon() === 'shield'"
              [class.rounded-full]="assistantIcon() === 'shield'"
              [class.shadow-[0_0_20px_rgba(16,185,129,0.4)]]="assistantIcon() === 'shield'">
        @if (assistantIcon() === 'shield') {
          <span class="material-symbols-outlined text-white text-2xl">shield</span>
        } @else {
          <div class="relative w-16 h-16 flex items-center justify-center animate-[bounce_3s_ease-in-out_infinite]" style="filter: drop-shadow(0 10px 15px rgba(16, 185, 129, 0.2));">
            <!-- Note: Replace the src below with the actual URL of your uploaded image -->
            <img alt="Aura Mascot" class="w-full h-full object-contain drop-shadow-lg" 
                 src="https://api.dicebear.com/7.x/bottts/svg?seed=StimFix&backgroundColor=transparent" />
          </div>
        }
      </button>

      <!-- Settings Panel Overlay -->
      <div class="fixed bottom-24 right-6 w-80 bg-[#1a1a1a] border border-white/10 rounded-2xl shadow-2xl transition-all duration-300 origin-bottom-right z-40"
           [class.opacity-0]="!isSettingsOpen()" 
           [class.scale-95]="!isSettingsOpen()" 
           [class.pointer-events-none]="!isSettingsOpen()">
        
        <div class="p-5">
          <div class="flex items-center gap-3 mb-6">
            <div class="size-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500">
              <span class="material-symbols-outlined">support_agent</span>
            </div>
            <div>
              <h2 class="font-bold text-white text-lg">StimFix AI</h2>
              <p class="text-xs text-gray-400">Chat Filter Settings</p>
            </div>
          </div>

          <div class="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
            <!-- Master Toggle -->
            <div class="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
              <div>
                <p class="text-sm font-bold text-white">Master Switch</p>
                <p class="text-[10px] text-gray-400">Enable/Disable all AI features</p>
              </div>
              <button 
                (click)="requestToggle('master')"
                class="relative flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors"
                [class.bg-emerald-500]="isMasterActive()"
                [class.bg-gray-600]="!isMasterActive()">
                <div class="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform"
                     [class.translate-x-5]="isMasterActive()"></div>
              </button>
            </div>

            <div class="h-px w-full bg-white/5"></div>

            <div class="flex items-center justify-between p-3 rounded-xl hover:bg-white/5 transition-colors">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-500 text-sm">face</span>
                <div>
                  <p class="text-xs font-bold text-white">Assistant Avatar</p>
                  <p class="text-[10px] text-gray-400">Switch between Mascot and Shield</p>
                </div>
              </div>
              <button 
                (click)="toggleAvatar()"
                class="relative flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors"
                [class.bg-emerald-500]="assistantIcon() === 'mascot'"
                [class.bg-gray-600]="assistantIcon() === 'shield'">
                <div class="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform flex items-center justify-center"
                     [class.translate-x-5]="assistantIcon() === 'mascot'">
                  @if (assistantIcon() === 'mascot') {
                    <span class="material-symbols-outlined text-[12px] text-emerald-500">face</span>
                  } @else {
                    <span class="material-symbols-outlined text-[12px] text-gray-600">shield</span>
                  }
                </div>
              </button>
            </div>

            <div class="h-px w-full bg-white/5"></div>

            <!-- Chat Filters Section -->
            <div class="mt-4" [class.opacity-50]="!isMasterActive()" [class.pointer-events-none]="!isMasterActive()">
              <h3 class="text-[10px] font-bold text-emerald-500 uppercase tracking-wider mb-2 px-1">Chat Filters</h3>
              <div class="space-y-1 bg-white/5 rounded-xl p-2 border border-white/5">
                <div class="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-emerald-500 text-sm">shield_person</span>
                    <div>
                      <p class="text-xs font-bold text-white">Filter Incoming</p>
                      <p class="text-[10px] text-gray-400">Turn toxicity into encouragement</p>
                    </div>
                  </div>
                  <button 
                    (click)="requestToggle('incoming')"
                    class="relative flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors"
                    [class.bg-emerald-500]="filterIncoming()"
                    [class.bg-gray-600]="!filterIncoming()">
                    <div class="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform"
                         [class.translate-x-4]="filterIncoming()"></div>
                  </button>
                </div>

                <div class="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-emerald-500 text-sm">record_voice_over</span>
                    <div>
                      <p class="text-xs font-bold text-white">Filter Outgoing</p>
                      <p class="text-[10px] text-gray-400">Soften your own messages</p>
                    </div>
                  </div>
                  <button 
                    (click)="requestToggle('outgoing')"
                    class="relative flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors"
                    [class.bg-emerald-500]="filterOutgoing()"
                    [class.bg-gray-600]="!filterOutgoing()">
                    <div class="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform"
                         [class.translate-x-4]="filterOutgoing()"></div>
                  </button>
                </div>

                <div class="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-emerald-500 text-sm">diversity_3</span>
                    <div>
                      <p class="text-xs font-bold text-white">Inclusivity Mode</p>
                      <p class="text-[10px] text-gray-400">Suggest respectful alternatives</p>
                    </div>
                  </div>
                  <button 
                    (click)="requestToggle('inclusivity')"
                    class="relative flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors"
                    [class.bg-emerald-500]="inclusivityMode()"
                    [class.bg-gray-600]="!inclusivityMode()">
                    <div class="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform"
                         [class.translate-x-4]="inclusivityMode()"></div>
                  </button>
                </div>

                @if (inclusivityMode()) {
                  <div class="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors ml-4 border-l-2 border-emerald-500/30">
                    <div class="flex items-center gap-2">
                      <span class="material-symbols-outlined text-emerald-500 text-sm">notifications_active</span>
                      <div>
                        <p class="text-xs font-bold text-white">Prompt for Inclusivity</p>
                        <p class="text-[10px] text-gray-400">Ask before replacing</p>
                      </div>
                    </div>
                    <button 
                      (click)="inclusivityPromptEnabled.update(v => !v)"
                      class="relative flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors"
                      [class.bg-emerald-500]="inclusivityPromptEnabled()"
                      [class.bg-gray-600]="!inclusivityPromptEnabled()">
                      <div class="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform"
                           [class.translate-x-4]="inclusivityPromptEnabled()"></div>
                    </button>
                  </div>
                }
              </div>
            </div>

            <!-- Focus Mode Section -->
            <div class="mt-4" [class.opacity-50]="!isMasterActive()" [class.pointer-events-none]="!isMasterActive()">
              <h3 class="text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-2 px-1">Focus & Productivity</h3>
              <div class="space-y-1 bg-white/5 rounded-xl p-2 border border-white/5">
                
                <div class="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-indigo-400 text-sm">psychology</span>
                    <div>
                      <p class="text-xs font-bold text-white">Focus Mode</p>
                      <p class="text-[10px] text-gray-400">Minimize distractions</p>
                    </div>
                  </div>
                  <button 
                    (click)="focusModeEnabled.update(v => !v)"
                    class="relative flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors"
                    [class.bg-indigo-500]="focusModeEnabled()"
                    [class.bg-gray-600]="!focusModeEnabled()">
                    <div class="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform"
                         [class.translate-x-4]="focusModeEnabled()"></div>
                  </button>
                </div>

                @if (focusModeEnabled()) {
                  <div class="p-2 ml-4 border-l-2 border-indigo-500/30 space-y-3">
                    
                    <!-- Mode Selector -->
                    <div class="flex bg-black/50 rounded-lg p-1">
                      <button (click)="setFocusMode('study')" class="flex-1 py-1 text-xs font-bold rounded-md transition-colors" [class.bg-indigo-500]="focusModeType() === 'study'" [class.text-white]="focusModeType() === 'study'" [class.text-gray-500]="focusModeType() !== 'study'">
                        Study
                      </button>
                      <button (click)="setFocusMode('freeflow')" class="flex-1 py-1 text-xs font-bold rounded-md transition-colors" [class.bg-indigo-500]="focusModeType() === 'freeflow'" [class.text-white]="focusModeType() === 'freeflow'" [class.text-gray-500]="focusModeType() !== 'freeflow'">
                        Freeflow
                      </button>
                    </div>

                    <!-- Stray Protection -->
                    <div class="flex items-center justify-between hover:bg-white/5 p-1 rounded transition-colors"
                         [class.opacity-50]="focusModeType() === 'freeflow'"
                         [class.pointer-events-none]="focusModeType() === 'freeflow'">
                      <div class="flex items-center gap-2">
                        <span class="material-symbols-outlined text-indigo-400 text-sm">visibility</span>
                        <div>
                          <p class="text-xs font-bold text-white">Stray Protection</p>
                          <p class="text-[10px] text-gray-400">Remind if you tab out</p>
                        </div>
                      </div>
                      <button 
                        (click)="focusStrayProtection.update(v => !v)"
                        class="relative flex h-4 w-7 cursor-pointer items-center rounded-full transition-colors"
                        [class.bg-indigo-500]="focusStrayProtection()"
                        [class.bg-gray-600]="!focusStrayProtection()">
                        <div class="absolute left-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform"
                             [class.translate-x-3]="focusStrayProtection()"></div>
                      </button>
                    </div>

                    <!-- Alarms & Checkpoints -->
                    <div class="flex flex-col hover:bg-white/5 p-1 rounded transition-colors">
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                          <span class="material-symbols-outlined text-indigo-400 text-sm">alarm</span>
                          <div>
                            <p class="text-xs font-bold text-white">Alarms & Checkpoints</p>
                            <p class="text-[10px] text-gray-400">Periodic reminders</p>
                          </div>
                        </div>
                        <button 
                          (click)="focusAlarmsEnabled.update(v => !v)"
                          class="relative flex h-4 w-7 cursor-pointer items-center rounded-full transition-colors"
                          [class.bg-indigo-500]="focusAlarmsEnabled()"
                          [class.bg-gray-600]="!focusAlarmsEnabled()">
                          <div class="absolute left-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform"
                               [class.translate-x-3]="focusAlarmsEnabled()"></div>
                        </button>
                      </div>
                      
                      @if (focusAlarmsEnabled()) {
                        <div class="mt-2 p-2 bg-black/30 rounded-lg border border-white/5">
                          <p class="text-[10px] text-gray-400 mb-2">Set focus duration limit:</p>
                          <div class="flex items-center gap-2">
                            <div class="flex-1 flex items-center bg-black/50 border border-white/10 rounded px-2 py-1">
                              <input type="number" min="0" max="24" [value]="alarmHours()" (input)="updateAlarmHours($event)" class="w-full bg-transparent text-xs text-white focus:outline-none text-center">
                              <span class="text-[10px] text-gray-500 ml-1">h</span>
                            </div>
                            <span class="text-gray-500 font-bold">:</span>
                            <div class="flex-1 flex items-center bg-black/50 border border-white/10 rounded px-2 py-1">
                              <input type="number" min="0" max="59" [value]="alarmMinutes()" (input)="updateAlarmMinutes($event)" class="w-full bg-transparent text-xs text-white focus:outline-none text-center">
                              <span class="text-[10px] text-gray-500 ml-1">m</span>
                            </div>
                          </div>
                          <button class="w-full mt-2 bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold py-1.5 rounded transition-colors">
                            Start Timer
                          </button>
                        </div>
                      }
                    </div>

                    <!-- Stimulus Overlay -->
                    <div class="flex items-center justify-between hover:bg-white/5 p-1 rounded transition-colors"
                         [class.opacity-50]="focusModeType() === 'freeflow'"
                         [class.pointer-events-none]="focusModeType() === 'freeflow'">
                      <div class="flex items-center gap-2">
                        <span class="material-symbols-outlined text-indigo-400 text-sm">smart_display</span>
                        <div>
                          <p class="text-xs font-bold text-white">Stimulus Overlay</p>
                          <p class="text-[10px] text-gray-400">Calming audio & visuals</p>
                        </div>
                      </div>
                      <button 
                        (click)="focusStimulusEnabled.update(v => !v)"
                        class="relative flex h-4 w-7 cursor-pointer items-center rounded-full transition-colors"
                        [class.bg-indigo-500]="focusStimulusEnabled()"
                        [class.bg-gray-600]="!focusStimulusEnabled()">
                        <div class="absolute left-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform"
                             [class.translate-x-3]="focusStimulusEnabled()"></div>
                      </button>
                    </div>

                  </div>
                }
              </div>
            </div>

            <!-- Dev Tools Section -->
            <div class="mt-6 flex flex-col items-center">
              <button (click)="devToolsExpanded.update(v => !v)" class="flex items-center gap-1 text-[10px] font-bold text-amber-500/50 hover:text-amber-500 uppercase tracking-wider mb-2 px-2 py-1 rounded-full hover:bg-amber-500/10 transition-colors">
                <span class="material-symbols-outlined text-[12px]">bug_report</span>
                Dev Tools
              </button>
              
              @if (devToolsExpanded()) {
                <div class="w-full space-y-2 bg-black/40 rounded-xl p-3 border border-amber-500/20">
                  <p class="text-[10px] text-amber-500/70 mb-1 font-bold">Simulated Chat Testing</p>
                  <button (click)="simulateToxicPlayer()" class="w-full flex items-center justify-center gap-2 px-3 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/20 rounded-lg text-xs font-medium transition-colors">
                    <span class="material-symbols-outlined text-sm">warning</span>
                    Inject Random Toxic Message
                  </button>
                  <div class="flex gap-2 mt-2">
                    <input #customSimInput type="text" placeholder="Custom incoming msg..." class="flex-1 bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500 transition-colors placeholder:text-gray-600" (keyup.enter)="simulateCustomMessage(customSimInput.value); customSimInput.value = ''">
                    <button (click)="simulateCustomMessage(customSimInput.value); customSimInput.value = ''" class="bg-amber-500/20 hover:bg-amber-500/40 text-amber-500 px-2 rounded-lg transition-colors flex items-center justify-center">
                      <span class="material-symbols-outlined text-sm">send</span>
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Confirmation Modal Overlay -->
      @if (showConfirmation()) {
        <div class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div class="bg-[#1a1a1a] rounded-2xl shadow-2xl max-w-sm w-full p-6 transform transition-all border border-white/10">
            <div class="flex items-center gap-3 mb-4 text-amber-500">
              <span class="material-symbols-outlined text-3xl">warning</span>
              <h3 class="text-lg font-bold text-white">Are you sure?</h3>
            </div>
            
            <p class="text-sm text-gray-300 mb-6">
              @switch (pendingAction()) {
                @case ('master') {
                  You are about to {{ isMasterActive() ? 'disable' : 'enable' }} the Master Filter. 
                  {{ isMasterActive() ? 'You will be exposed to unfiltered chat.' : 'AI protection will be active.' }}
                }
                @case ('incoming') {
                  You are about to {{ filterIncoming() ? 'disable' : 'enable' }} incoming message filtering.
                  {{ filterIncoming() ? 'You may see toxic messages from others.' : 'Toxic messages will be converted to encouragement.' }}
                }
                @case ('outgoing') {
                  You are about to {{ filterOutgoing() ? 'disable' : 'enable' }} outgoing message filtering.
                  {{ filterOutgoing() ? 'Your messages will be sent exactly as typed, risking bans.' : 'Your messages will be softened if they contain profanity.' }}
                }
                @case ('inclusivity') {
                  You are about to {{ inclusivityMode() ? 'disable' : 'enable' }} Inclusivity Mode.
                  {{ inclusivityMode() ? 'You will no longer receive suggestions for respectful language.' : 'The AI will analyze your messages and suggest inclusive alternatives.' }}
                }
              }
              Would you like to continue?
            </p>
            
            <div class="flex gap-3 justify-end">
              <button (click)="cancelToggle()" class="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:bg-white/5 transition-colors">
                Cancel
              </button>
              <button (click)="confirmToggle()" class="px-4 py-2 rounded-lg text-sm font-bold bg-emerald-500 text-white hover:bg-emerald-600 shadow-md transition-colors">
                Yes, Continue
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Inclusivity Prompt Modal -->
      @if (pendingInclusivity()) {
        <div class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div class="bg-[#1a1a1a] rounded-2xl shadow-2xl max-w-md w-full p-6 transform transition-all border border-white/10">
            <div class="flex items-center gap-3 mb-4 text-emerald-500">
              <span class="material-symbols-outlined text-3xl">diversity_3</span>
              <h3 class="text-lg font-bold text-white">Inclusivity Suggestion</h3>
            </div>
            
            <p class="text-sm text-gray-300 mb-4">
              Would you like to rephrase this message to be more inclusive?
            </p>

            <div class="space-y-3 mb-6">
              <div class="p-3 rounded-xl bg-white/5 border border-white/5">
                <p class="text-[10px] font-bold text-gray-500 uppercase mb-1">Original</p>
                <p class="text-sm text-gray-400 line-through opacity-70">{{ pendingInclusivity()?.original }}</p>
              </div>
              
              <p class="text-[10px] font-bold text-emerald-500 uppercase mt-4 mb-2">Options</p>
              
              <div class="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
                @for (suggestion of pendingInclusivity()?.suggestions; track suggestion) {
                  <button (click)="handleInclusivityResponse('yes', suggestion)" class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors text-left group">
                    <div class="flex items-center justify-between">
                      <p class="text-sm text-white font-medium">{{ suggestion }}</p>
                      <span class="material-symbols-outlined text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity text-sm">send</span>
                    </div>
                  </button>
                }
                @if (!pendingInclusivity()?.suggestions?.length) {
                  <button (click)="handleInclusivityResponse('yes', pendingInclusivity()?.suggested!)" class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors text-left group">
                    <div class="flex items-center justify-between">
                      <p class="text-sm text-white font-medium">{{ pendingInclusivity()?.suggested }}</p>
                      <span class="material-symbols-outlined text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity text-sm">send</span>
                    </div>
                  </button>
                }
              </div>
            </div>
            
            <div class="flex flex-col gap-2">
              <button (click)="handleInclusivityResponse('no')" class="w-full py-2 rounded-lg text-sm font-bold text-gray-300 bg-white/10 hover:bg-white/20 transition-colors">
                No, keep original
              </button>
              <button (click)="handleInclusivityResponse('never')" class="py-2 rounded-lg text-xs font-bold text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors mt-1">
                Do not remind me again
              </button>
            </div>
          </div>
        </div>
      }

    </main>
  `,
  styles: []
})
export class App {
  private aiFilter = inject(AiFilterService);

  // State
  assistantIcon = signal<'shield' | 'mascot'>('mascot');
  isSettingsOpen = signal(false);
  devToolsExpanded = signal(false);
  isMasterActive = signal(true);
  filterIncoming = signal(true);
  filterOutgoing = signal(true);
  inclusivityMode = signal(false);
  inclusivityPromptEnabled = signal(true);
  
  // Focus Mode State
  focusModeEnabled = signal(false);
  focusModeType = signal<'study' | 'freeflow'>('study');
  focusStrayProtection = signal(false);
  focusAlarmsEnabled = signal(false);
  focusStimulusEnabled = signal(false);
  
  alarmHours = signal(0);
  alarmMinutes = signal(30);
  
  strayNotification = signal<string | null>(null);
  
  showConfirmation = signal(false);
  pendingAction = signal<ToggleAction>(null);
  
  pendingInclusivity = signal<{original: string, suggested: string, suggestions: string[], id: number, baseModified: boolean, baseText: string} | null>(null);

  chatMessages = signal<ChatMessage[]>([]);
  chatInput = new FormControl('');
  isProcessing = signal(false);
  private msgIdCounter = 0;

  @HostListener('document:visibilitychange')
  onVisibilityChange() {
    if (this.isMasterActive() && this.focusModeEnabled() && this.focusStrayProtection()) {
      if (document.hidden) {
        // User tabbed out
      } else {
        // User came back
        if (this.focusModeType() === 'study') {
          this.showNotification("StimFix AI: You tabbed out! Stay focused on your study session.");
        } else {
          this.showNotification("StimFix AI: Welcome back to your Freeflow session.");
        }
      }
    }
  }

  showNotification(msg: string) {
    this.strayNotification.set(msg);
    setTimeout(() => this.strayNotification.set(null), 5000);
  }

  setFocusMode(mode: 'study' | 'freeflow') {
    this.focusModeType.set(mode);
    if (mode === 'study') {
      this.focusStrayProtection.set(true);
      this.focusAlarmsEnabled.set(true);
    } else {
      this.focusStrayProtection.set(false);
      this.focusAlarmsEnabled.set(false);
      this.focusStimulusEnabled.set(false);
    }
  }

  updateAlarmHours(event: Event) {
    const val = parseInt((event.target as HTMLInputElement).value) || 0;
    this.alarmHours.set(Math.max(0, Math.min(24, val)));
  }

  updateAlarmMinutes(event: Event) {
    const val = parseInt((event.target as HTMLInputElement).value) || 0;
    this.alarmMinutes.set(Math.max(0, Math.min(59, val)));
  }

  toggleSettings() {
    this.isSettingsOpen.update(v => !v);
  }

  toggleAvatar() {
    this.assistantIcon.update(v => v === 'shield' ? 'mascot' : 'shield');
  }

  getDisplayText(msg: ChatMessage): string {
    if (!msg.wasModified) return msg.original;
    if (!this.isMasterActive()) return msg.original;
    
    if (msg.filterType === 'incoming' && !this.filterIncoming()) return msg.original;
    if (msg.filterType === 'outgoing' && !this.filterOutgoing()) return msg.original;
    if (msg.filterType === 'inclusivity' && !this.inclusivityMode()) return msg.original;
    
    return msg.filtered;
  }

  // Actions
  requestToggle(action: ToggleAction) {
    this.pendingAction.set(action);
    this.showConfirmation.set(true);
  }

  cancelToggle() {
    this.showConfirmation.set(false);
    this.pendingAction.set(null);
  }

  confirmToggle() {
    const action = this.pendingAction();
    if (action === 'master') {
      this.isMasterActive.update(v => !v);
    } else if (action === 'incoming') {
      this.filterIncoming.update(v => !v);
    } else if (action === 'outgoing') {
      this.filterOutgoing.update(v => !v);
    } else if (action === 'inclusivity') {
      this.inclusivityMode.update(v => !v);
    }
    this.showConfirmation.set(false);
    this.pendingAction.set(null);
  }

  handleInclusivityResponse(action: 'yes' | 'no' | 'never', selectedSuggestion?: string) {
    const pending = this.pendingInclusivity();
    if (!pending) return;
    
    if (action === 'never') {
      this.inclusivityPromptEnabled.set(false);
      this.markAsDone(pending.id, pending.suggested, true, 'inclusivity');
    } else if (action === 'yes') {
      this.markAsDone(pending.id, selectedSuggestion || pending.suggested, true, 'inclusivity');
    } else if (action === 'no') {
      this.markAsDone(pending.id, pending.baseText, pending.baseModified, 'outgoing');
    }
    
    this.pendingInclusivity.set(null);
    this.isProcessing.set(false);
  }

  markAsDone(id: number, filtered: string, wasModified: boolean, filterType?: 'incoming' | 'outgoing' | 'inclusivity') {
    this.chatMessages.update(msgs => msgs.map(msg => 
      msg.id === id ? {
        ...msg,
        filtered,
        wasModified,
        filterType,
        isProcessing: false
      } : msg
    ));
  }

  simulateToxicPlayer() {
    const toxicMessages = [
      "you guys are absolute garbage uninstall the game",
      "stop feeding mid you idiot",
      "worst team ever gg go next"
    ];
    const randomMsg = toxicMessages[Math.floor(Math.random() * toxicMessages.length)];
    this.chatInput.setValue(randomMsg);
    this.sendMessage('other');
  }

  simulateCustomMessage(text: string) {
    if (!text.trim()) return;
    this.chatInput.setValue(text);
    this.sendMessage('other');
  }

  async sendMessage(sender: 'me' | 'other') {
    const text = this.chatInput.value?.trim();
    if (!text) return;

    this.chatInput.setValue('');
    const id = this.msgIdCounter++;
    
    this.chatMessages.update(msgs => [...msgs, {
      id,
      sender,
      original: text,
      filtered: text,
      wasModified: false,
      isProcessing: true
    }]);

    if (!this.isMasterActive()) {
      this.markAsDone(id, text, false);
      return;
    }

    this.isProcessing.set(true);

    if (sender === 'other') {
      if (this.filterIncoming()) {
        const result = await this.aiFilter.processMessage(text, 'incoming');
        this.markAsDone(id, result.filtered, result.wasModified, 'incoming');
      } else {
        this.markAsDone(id, text, false);
      }
      this.isProcessing.set(false);
      return;
    }

    if (sender === 'me') {
      let currentText = text;
      let modifiedByOutgoing = false;

      if (this.filterOutgoing()) {
        const result = await this.aiFilter.processMessage(currentText, 'outgoing');
        if (result.wasModified) {
          currentText = result.filtered;
          modifiedByOutgoing = true;
        }
      }

      if (this.inclusivityMode()) {
        const result = await this.aiFilter.processMessage(currentText, 'inclusivity');
        if (result.wasModified) {
          if (this.inclusivityPromptEnabled()) {
             this.pendingInclusivity.set({
               original: currentText,
               suggested: result.filtered,
               suggestions: result.suggestions || [],
               id,
               baseModified: modifiedByOutgoing,
               baseText: currentText
             });
             return; // Wait for user action
          } else {
             currentText = result.filtered;
             this.markAsDone(id, currentText, true, 'inclusivity');
             this.isProcessing.set(false);
             return;
          }
        }
      }

      this.markAsDone(id, currentText, modifiedByOutgoing, 'outgoing');
      this.isProcessing.set(false);
    }
  }
}

