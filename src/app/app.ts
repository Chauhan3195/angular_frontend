import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule, FormsModule, HttpClientModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App implements OnInit {
  files: File[] = [];
  uploading: boolean = false;
  uploadedFileNames: string[] = [];

   // 🔹 Chat
  message: string = '';
  messages: { role: string; text: string }[] = [];
  loading: boolean = false;
  constructor(private http: HttpClient) {}
  chats: any[] = [];
  activeChatId: string = '';

  private ensureActiveChat() {
    if (this.chats.length === 0) {
      this.createNewChat();
      return;
    }
    if (!this.activeChatId) {
      this.activeChatId = this.chats[0].id;
      this.messages = this.chats[0].messages;
      return;
    }
    const active = this.getActiveChat();
    if (!active) {
      this.activeChatId = this.chats[0].id;
      this.messages = this.chats[0].messages;
    }
  }

  stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '');
  }

  private refreshUploadedFilesFromServer() {
    this.http.get<{ files: string[] }>('http://127.0.0.1:8000/files').subscribe({
      next: (res) => {
        const list = Array.isArray(res?.files) ? res.files : [];
        this.uploadedFileNames = list;
        localStorage.setItem('uploadedFiles', JSON.stringify(list));
      },
      error: (err) => {
        console.error('Failed to refresh uploaded files:', err);
      }
    });
  }

   // called when upload button is clicked
  onFileSelected(event: any) {
  const selectedFiles = event.target.files;

    if (selectedFiles && selectedFiles.length > 0) {
      const newFiles = Array.from(selectedFiles) as File[];
      this.files = [...this.files, ...newFiles];

    } 
    else {
            this.files = [];
      }
  }

    // ✅ called when upload button is clicked
    uploadFiles() {
      if (this.files.length === 0) {
        alert('Please select files first');
        return;
      
      }

      this.uploading = true;
      const formData = new FormData();
        // If multiple files
      for (let file of this.files) {
        formData.append('files', file); // must match backend param name
      }
      
      this.http.post('http://127.0.0.1:8000/upload', formData)
      .subscribe({
        next: (res: any) => {
          this.uploading = false;
          // Source of truth: refresh list from backend disk
          this.refreshUploadedFilesFromServer();

          // If backend sent a message (including duplicate warning), show it
          if (res?.message) {
            alert(res.message);
            setTimeout(() => {
              window.location.reload();
            }, 100);
          } else {
            alert('Files uploaded successfully!');
            setTimeout(() => {
              window.location.reload();
            }, 100);

          }

          // Clear selected files after attempt
          this.files = [];
        },
        error: (err) => {
          console.error('Upload error:', err);
          this.uploading = false;
          // Keep UI consistent even if upload partially succeeded
          this.refreshUploadedFilesFromServer();
          alert('Upload failed!');
          window.location.reload();
        }
      });
    }

      // ================= CHAT =================

    sendMessage() {
      if (!this.message.trim()) return;
      this.ensureActiveChat();
  
      const userMessage = this.message;
  
      // add user message
      this.messages.push({
        role: 'user',
        text: userMessage
      });
  
      this.message = '';
      this.loading = true;
      const activeChat = this.getActiveChat();
      if (activeChat && activeChat.title === 'New Chat') {
        activeChat.title = this.makeChatTitleFrom(userMessage);
      }
      // Persist messages + title so refresh doesn't lose history
      this.saveChats();
  
      // call backend
      this.http.post('http://localhost:8000/chat', {
        message: userMessage,
        history: this.messages
      }).subscribe({
        next: (res: any) => {
          const res_clean = this.stripHtml(res.answer);
          console.log("API response received:", res_clean);
          this.messages.push({
            role: 'bot',
            text: res_clean
          });
          // Persist the active chat messages
          this.saveChats();
          // Legacy: keep this for backward compatibility if you used it earlier
          localStorage.setItem('chatMessages', JSON.stringify(this.messages));
          console.log("2. Message pushed to array",res.answer);
          this.loading = false;
        },
        
        error: () => {
          this.messages.push({
            role: 'bot',
            text: 'Error occurred'
          });
          this.saveChats();
          this.loading = false;
        }
      
      });

    }

    deleteUploadedFile(filename: string) {
      const url = `http://127.0.0.1:8000/delete/${encodeURIComponent(filename)}`;
    
      this.http.delete(url).subscribe({
        next: (res: any) => {
          this.refreshUploadedFilesFromServer();
          alert(res?.message ? 'File deleted successfully' : 'File deleted successfully');
          setTimeout(() => {
            window.location.reload();
          }, 100);

        },
        error: (err) => {
          console.error('Delete failed:', err);
          alert('Delete failed!');
          setTimeout(() => {
            window.location.reload();
          }, 100);

        }
      });
    }
  
    // optional: send on Enter key
    onEnter(event: KeyboardEvent) {
      if (event.key === 'Enter') {
        this.sendMessage();
      }
    }

    ngOnInit(): void {
      const savedChats = localStorage.getItem('chats');
    
      if (savedChats) {
        this.chats = JSON.parse(savedChats);
    
        if (this.chats.length > 0) {
          this.activeChatId = this.chats[0].id;
          this.messages = this.chats[0].messages;
        }
      }
      // Migration path: if older version stored only chatMessages, restore into a chat
      if (this.chats.length === 0) {
        const savedMessages = localStorage.getItem('chatMessages');
        if (savedMessages) {
          const restored = JSON.parse(savedMessages);
          const newChat = {
            id: Date.now().toString(),
            title: 'Restored Chat',
            messages: Array.isArray(restored) ? restored : []
          };
          this.chats = [newChat];
          this.activeChatId = newChat.id;
          this.messages = newChat.messages;
          this.saveChats();
        }
      }
      this.ensureActiveChat();
      const savedFiles = localStorage.getItem('uploadedFiles');
      if (savedFiles) {
        this.uploadedFileNames = JSON.parse(savedFiles);
      }
      // Sync once from backend (handles duplicates / multi-device / cleared cache)
      this.refreshUploadedFilesFromServer();
      
    }

    createNewChat() {
      const newChat = {
        id: Date.now().toString(),
        title: 'New Chat',
        messages: []
      };
    
      this.chats.unshift(newChat);
      this.activeChatId = newChat.id;
      this.messages = newChat.messages;
    
      this.saveChats();
    }

    selectChat(chat: any) {
      this.activeChatId = chat.id;
      this.messages = chat.messages;
    }

    saveChats() {
      localStorage.setItem('chats', JSON.stringify(this.chats));
    }
    
    clearAllChats() {
      this.chats = [];
      this.messages = [];
      this.activeChatId = '';
    
      localStorage.removeItem('chats');
    }

    deleteChat(chat: any, event: Event) {
      event.stopPropagation(); // prevents opening chat when deleting
    
      this.chats = this.chats.filter(c => c.id !== chat.id);
    
      // If deleted chat was active
      if (this.activeChatId === chat.id) {
        if (this.chats.length > 0) {
          this.activeChatId = this.chats[0].id;
          this.messages = this.chats[0].messages;
        } else {
          this.activeChatId = '';
          this.messages = [];
        }
      }
    
      this.saveChats();
    }

    private makeChatTitleFrom(text: string) {
      const cleaned = (text || '').trim().replace(/\s+/g, ' ');
      if (!cleaned) return 'New Chat';
      return cleaned.length > 28 ? cleaned.slice(0, 28) + '…' : cleaned;
    }
    
    private getActiveChat() {
      return this.chats.find(c => c.id === this.activeChatId);
    }
}
