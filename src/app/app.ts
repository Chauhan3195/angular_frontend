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

   // 🔹 Chat
  message: string = '';
  messages: { role: string; text: string }[] = [];
  loading: boolean = false;
  constructor(private http: HttpClient) {}

  stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '');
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
      const fileNames = this.files.map(file => file.name);
      localStorage.setItem('uploadedFiles', JSON.stringify(fileNames));

      
      this.http.post('http://127.0.0.1:8000/upload', formData)
      .subscribe({
        next: () => {
          this.uploading = false;
          alert('Files uploaded successfully!');
        },
        error: (err) => {
          console.error('Upload error:', err);
          this.uploading = false;
          alert('Upload failed!');
        }
      });
    }

      // ================= CHAT =================

    sendMessage() {
      if (!this.message.trim()) return;
  
      const userMessage = this.message;
  
      // add user message
      this.messages.push({
        role: 'user',
        text: userMessage
      });
  
      this.message = '';
      this.loading = true;
  
      // call backend
      this.http.post('http://localhost:8000/chat', {
        message: userMessage
      }).subscribe({
        next: (res: any) => {
          const res_clean = this.stripHtml(res.answer);
          console.log("API response received:", res_clean);
          this.messages.push({
            role: 'bot',
            text: res_clean
          });
          localStorage.setItem('chatMessages', JSON.stringify(this.messages));
          console.log("2. Message pushed to array",res.answer);
          this.loading = false;
        },
        
        error: () => {
          this.messages.push({
            role: 'bot',
            text: 'Error occurred'
          });
          this.loading = false;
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
      const savedMessages = localStorage.getItem('chatMessages');
      if (savedMessages) {
        this.messages = JSON.parse(savedMessages);
      }
    }
    
}
