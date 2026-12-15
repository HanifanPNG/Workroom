<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTaskRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        // Login dan keanggotaan workspace dijaga oleh middleware pada route.
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        // {workspace} pada URL sudah diubah menjadi model oleh route model binding.
        $workspace = $this->route('workspace');

        if (! $workspace instanceof Workspace) {
            abort(404);
        }

        return [
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:5000'],
            'assignee_id' => [
                'nullable',
                'integer',
                // User boleh ditugaskan hanya jika menjadi anggota workspace pada URL.
                Rule::exists('workspace_members', 'user_id')
                    ->where('workspace_id', $workspace->id),
            ],
            'due_date' => ['nullable', 'date'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'title.required' => 'Isi judul tugas terlebih dahulu.',
            'title.string' => 'Judul tugas harus berupa teks.',
            'title.max' => 'Judul tugas maksimal 160 karakter.',
            'description.string' => 'Deskripsi harus berupa teks.',
            'description.max' => 'Deskripsi maksimal 5000 karakter.',
            'assignee_id.integer' => 'Pilih anggota yang tersedia.',
            'assignee_id.exists' => 'Pilih anggota dari workspace ini untuk mengerjakan tugas.',
            'due_date.date' => 'Isi tenggat dengan tanggal yang valid.',
        ];
    }
}
